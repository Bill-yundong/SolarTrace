import type { SolarPanel, OptimizationResult, WeatherData, TerrainPoint, ArrayConfiguration } from '../types';
import { degToRad } from './vector3';
import { calculateSolarPosition, getSunriseSunset } from './solarPosition';
import { calculatePanelShadowPercentage } from './shadowCalculation';

export interface OptimizationParams {
  latitude: number;
  longitude: number;
  elevation: number;
  panels: SolarPanel[];
  weatherData: WeatherData[];
  terrainPoints: TerrainPoint[];
  startDate?: Date;
  endDate?: Date;
}

export const findOptimalTiltAsync = async (
  params: OptimizationParams,
  onProgress?: (progress: number, message: string) => void
): Promise<OptimizationResult> => {
  const startTime = performance.now();
  
  onProgress?.(0, '初始化优化参数...');
  await yieldToMain();
  
  const {
    latitude,
    longitude,
    panels,
    weatherData,
    terrainPoints,
    startDate = new Date(),
    endDate = new Date(startDate.getTime() + 365 * 24 * 60 * 60 * 1000)
  } = params;

  onProgress?.(5, '分析历史气象数据...');
  await yieldToMain();

  const seasonalData = analyzeSeasonalPatterns(weatherData, latitude);
  
  onProgress?.(15, '执行粗粒度搜索...');
  await yieldToMain();

  const coarseResults = await performCoarseSearch(
    latitude,
    longitude,
    panels,
    terrainPoints,
    seasonalData,
    startDate,
    endDate,
    (progress) => onProgress?.(15 + progress * 0.3, `粗粒度搜索: ${Math.round(progress * 100)}%`)
  );

  onProgress?.(50, '执行精细粒度优化...');
  await yieldToMain();

  const bestCoarseResult = findBestResult(coarseResults);
  
  const fineResults = await performFineSearch(
    latitude,
    longitude,
    panels,
    terrainPoints,
    seasonalData,
    startDate,
    endDate,
    bestCoarseResult.tilt,
    bestCoarseResult.azimuth,
    (progress) => onProgress?.(50 + progress * 0.4, `精细优化: ${Math.round(progress * 100)}%`)
  );

  onProgress?.(90, '计算最优解置信度...');
  await yieldToMain();

  const bestFineResult = findBestResult(fineResults);
  
  const confidence = calculateConfidence(
    bestFineResult,
    fineResults,
    weatherData.length
  );

  const endTime = performance.now();
  const analysisTime = (endTime - startTime) / 1000;

  onProgress?.(100, '优化完成！');
  await yieldToMain();

  return {
    optimalTilt: Math.round(bestFineResult.tilt * 100) / 100,
    optimalAzimuth: Math.round(bestFineResult.azimuth * 100) / 100,
    expectedGain: Math.round(bestFineResult.gain * 100) / 100,
    confidence: Math.round(confidence * 100) / 100,
    analysisTime
  };
};

interface TiltResult {
  tilt: number;
  azimuth: number;
  gain: number;
  shadowLoss: number;
  energyOutput: number;
}

const yieldToMain = async (): Promise<void> => {
  return new Promise(resolve => setTimeout(resolve, 0));
};

const analyzeSeasonalPatterns = (
  weatherData: WeatherData[],
  latitude: number
): {
  monthlySolarRadiation: number[];
  seasonalTiltEstimate: number;
} => {
  const monthlyRadiation = Array(12).fill(0);
  const monthlyCount = Array(12).fill(0);

  weatherData.forEach(data => {
    const date = new Date(data.date);
    const month = date.getMonth();
    monthlyRadiation[month] += data.solarRadiation;
    monthlyCount[month]++;
  });

  const avgMonthlyRadiation = monthlyRadiation.map((total, index) => 
    monthlyCount[index] > 0 ? total / monthlyCount[index] : 0
  );

  const seasonalTilt = calculateSeasonalTilt(latitude, avgMonthlyRadiation);

  return {
    monthlySolarRadiation: avgMonthlyRadiation,
    seasonalTiltEstimate: seasonalTilt
  };
};

const calculateSeasonalTilt = (
  latitude: number,
  monthlyRadiation: number[]
): number => {
  const winterMonths = [11, 0, 1];
  const summerMonths = [5, 6, 7];
  
  const winterRadiation = winterMonths.reduce((sum, m) => sum + monthlyRadiation[m], 0) / 3;
  const summerRadiation = summerMonths.reduce((sum, m) => sum + monthlyRadiation[m], 0) / 3;
  
  const ratio = winterRadiation / (summerRadiation || 1);
  
  if (ratio > 0.8) {
    return latitude;
  } else if (ratio > 0.5) {
    return latitude - 5;
  } else {
    return latitude - 10;
  }
};

const performCoarseSearch = async (
  latitude: number,
  longitude: number,
  panels: SolarPanel[],
  terrainPoints: TerrainPoint[],
  seasonalData: { monthlySolarRadiation: number[]; seasonalTiltEstimate: number },
  startDate: Date,
  endDate: Date,
  onProgress: (progress: number) => void
): Promise<TiltResult[]> => {
  const results: TiltResult[] = [];
  
  const baseTilt = seasonalData.seasonalTiltEstimate;
  const tiltRange = Math.max(15, Math.abs(latitude - baseTilt) + 10);
  const minTilt = Math.max(0, baseTilt - tiltRange);
  const maxTilt = Math.min(90, baseTilt + tiltRange);
  
  const tiltStep = 5;
  const azimuthStep = 15;
  
  const totalIterations = 
    Math.ceil((maxTilt - minTilt) / tiltStep) + 
    Math.ceil(360 / azimuthStep);
  
  let completedIterations = 0;

  for (let tilt = minTilt; tilt <= maxTilt; tilt += tiltStep) {
    for (let azimuth = 135; azimuth <= 225; azimuth += azimuthStep) {
      const result = await evaluateTiltConfiguration(
        tilt,
        azimuth,
        latitude,
        longitude,
        panels,
        terrainPoints,
        seasonalData.monthlySolarRadiation,
        startDate,
        endDate
      );
      
      results.push(result);
      
      completedIterations++;
      onProgress(completedIterations / totalIterations);
      await yieldToMain();
    }
  }
  
  return results;
};

const performFineSearch = async (
  latitude: number,
  longitude: number,
  panels: SolarPanel[],
  terrainPoints: TerrainPoint[],
  seasonalData: { monthlySolarRadiation: number[]; seasonalTiltEstimate: number },
  startDate: Date,
  endDate: Date,
  baseTilt: number,
  baseAzimuth: number,
  onProgress: (progress: number) => void
): Promise<TiltResult[]> => {
  const results: TiltResult[] = [];
  
  const tiltRange = 5;
  const azimuthRange = 15;
  
  const tiltStep = 1;
  const azimuthStep = 3;
  
  const totalIterations = 
    Math.ceil((tiltRange * 2) / tiltStep) * 
    Math.ceil((azimuthRange * 2) / azimuthStep);
  
  let completedIterations = 0;

  for (let tilt = baseTilt - tiltRange; tilt <= baseTilt + tiltRange; tilt += tiltStep) {
    for (let azimuth = baseAzimuth - azimuthRange; azimuth <= baseAzimuth + azimuthRange; azimuth += azimuthStep) {
      const result = await evaluateTiltConfiguration(
        Math.max(0, Math.min(90, tilt)),
        Math.max(0, Math.min(360, azimuth)),
        latitude,
        longitude,
        panels,
        terrainPoints,
        seasonalData.monthlySolarRadiation,
        startDate,
        endDate
      );
      
      results.push(result);
      
      completedIterations++;
      onProgress(completedIterations / totalIterations);
      await yieldToMain();
    }
  }
  
  return results;
};

const evaluateTiltConfiguration = async (
  tilt: number,
  azimuth: number,
  latitude: number,
  longitude: number,
  panels: SolarPanel[],
  terrainPoints: TerrainPoint[],
  monthlySolarRadiation: number[],
  startDate: Date,
  endDate: Date
): Promise<TiltResult> => {
  const modifiedPanels = panels.map(panel => ({
    ...panel,
    tilt,
    azimuth
  }));

  let totalEnergyOutput = 0;
  let totalShadowLoss = 0;
  let daysAnalyzed = 0;

  const sampleDates = generateSampleDates(startDate, endDate, 12);

  for (const date of sampleDates) {
    const month = date.getMonth();
    const dailyRadiation = monthlySolarRadiation[month] || 5;
    
    const { sunrise, sunset } = getSunriseSunset(date, latitude, longitude);
    const daylightHours = (sunset.getTime() - sunrise.getTime()) / (1000 * 60 * 60);
    
    const hourlySamples = 4;
    let dailyShadowLoss = 0;
    
    for (let i = 0; i < hourlySamples; i++) {
      const hourProgress = i / hourlySamples;
      const sampleTime = new Date(
        sunrise.getTime() + hourProgress * (sunset.getTime() - sunrise.getTime())
      );
      
      const solarPosition = calculateSolarPosition(sampleTime, latitude, longitude);
      
      let sampleShadowLoss = 0;
      for (const panel of modifiedPanels) {
        const otherPanels = modifiedPanels.filter(p => p.id !== panel.id);
        const shadowPercentage = calculatePanelShadowPercentage(
          panel,
          otherPanels,
          solarPosition,
          terrainPoints
        );
        sampleShadowLoss += shadowPercentage;
      }
      
      dailyShadowLoss += sampleShadowLoss / modifiedPanels.length;
    }
    
    const avgDailyShadowLoss = dailyShadowLoss / hourlySamples;
    const effectiveRadiation = dailyRadiation * (1 - avgDailyShadowLoss / 100);
    
    const tiltFactor = calculateTiltFactor(tilt, latitude, date);
    
    totalEnergyOutput += effectiveRadiation * tiltFactor * daylightHours;
    totalShadowLoss += avgDailyShadowLoss;
    daysAnalyzed++;
  }

  const baselineGain = calculateBaselineGain(latitude, monthlySolarRadiation);
  const actualGain = totalEnergyOutput / (daysAnalyzed || 1);
  const relativeGain = ((actualGain - baselineGain) / baselineGain) * 100;

  return {
    tilt,
    azimuth,
    gain: relativeGain,
    shadowLoss: totalShadowLoss / (daysAnalyzed || 1),
    energyOutput: totalEnergyOutput
  };
};

const calculateTiltFactor = (
  tilt: number,
  latitude: number,
  date: Date
): number => {
  const dayOfYear = getDayOfYear(date);
  const declination = 23.45 * Math.sin(degToRad((360 / 365) * (dayOfYear - 81)));
  
  const tiltRad = degToRad(tilt);
  const latRad = degToRad(latitude);
  const decRad = degToRad(declination);
  
  const cosIncidence = 
    Math.sin(decRad) * Math.sin(latRad) * Math.cos(tiltRad) -
    Math.sin(decRad) * Math.cos(latRad) * Math.sin(tiltRad) +
    Math.cos(decRad) * Math.cos(latRad) * Math.cos(tiltRad) +
    Math.cos(decRad) * Math.sin(latRad) * Math.sin(tiltRad);
  
  const horizontalFactor = 
    Math.sin(decRad) * Math.sin(latRad) + 
    Math.cos(decRad) * Math.cos(latRad);
  
  return Math.max(0, cosIncidence / (horizontalFactor || 1));
};

const getDayOfYear = (date: Date): number => {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - start.getTime();
  const oneDay = 1000 * 60 * 60 * 24;
  return Math.floor(diff / oneDay);
};

const generateSampleDates = (
  startDate: Date,
  endDate: Date,
  samplesPerMonth: number
): Date[] => {
  const dates: Date[] = [];
  const totalDays = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
  const interval = totalDays / (samplesPerMonth * 12);
  
  for (let i = 0; i < samplesPerMonth * 12; i++) {
    dates.push(new Date(startDate.getTime() + i * interval * 1000 * 60 * 60 * 24));
  }
  
  return dates;
};

const calculateBaselineGain = (
  _latitude: number,
  monthlySolarRadiation: number[]
): number => {
  const annualRadiation = monthlySolarRadiation.reduce((sum, r) => sum + r, 0);
  return annualRadiation * 0.75;
};

const findBestResult = (results: TiltResult[]): TiltResult => {
  if (results.length === 0) {
    return { tilt: 0, azimuth: 180, gain: 0, shadowLoss: 0, energyOutput: 0 };
  }
  
  return results.reduce((best, current) => 
    current.gain > best.gain ? current : best
  );
};

const calculateConfidence = (
  bestResult: TiltResult,
  allResults: TiltResult[],
  dataPoints: number
): number => {
  const gains = allResults.map(r => r.gain);
  const meanGain = gains.reduce((a, b) => a + b, 0) / gains.length;
  const variance = gains.reduce((sum, g) => sum + Math.pow(g - meanGain, 2), 0) / gains.length;
  const stdDev = Math.sqrt(variance);
  
  const zScore = stdDev > 0 ? (bestResult.gain - meanGain) / stdDev : 0;
  
  const dataFactor = Math.min(1, dataPoints / 100);
  
  const confidence = 50 + Math.min(45, zScore * 5) * dataFactor;
  
  return Math.max(0, Math.min(100, confidence));
};

export const calculateArrayEnergyOutput = (
  configuration: ArrayConfiguration,
  latitude: number,
  longitude: number,
  weatherData: WeatherData[]
): number => {
  let totalOutput = 0;
  
  weatherData.forEach(data => {
    const date = new Date(data.date);
    const solarPosition = calculateSolarPosition(date, latitude, longitude);
    
    if (solarPosition.altitude <= 0) return;
    
    const tiltFactor = calculateTiltFactor(
      configuration.panels[0]?.tilt || latitude,
      latitude,
      date
    );
    
    const effectiveRadiation = data.solarRadiation * tiltFactor * (1 - data.cloudCover / 100);
    
    const panelArea = configuration.panels.reduce((sum, p) => sum + p.width * p.height, 0);
    const avgEfficiency = configuration.panels.reduce((sum, p) => sum + p.efficiency, 0) / configuration.panels.length;
    
    const dailyOutput = effectiveRadiation * panelArea * avgEfficiency;
    totalOutput += dailyOutput;
  });
  
  return totalOutput;
};
