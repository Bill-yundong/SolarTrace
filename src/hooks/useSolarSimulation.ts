import { useState, useEffect, useCallback, useRef } from 'react';
import type { SolarPanel, ShadowInfo, SolarPosition, OptimizationResult, TerrainPoint } from '../types';
import { calculateShadowMatrix } from '../geometry/shadowCalculation';
import { calculateSolarPosition, getSunriseSunset } from '../geometry/solarPosition';
import { findOptimalTiltAsync } from '../geometry/tiltOptimization';
import { elevationService } from '../services/elevationService';

export interface SimulationState {
  currentTime: Date;
  solarPosition: SolarPosition | null;
  shadowInfos: ShadowInfo[];
  isRunning: boolean;
  playSpeed: number;
  sunrise: Date | null;
  sunset: Date | null;
}

export interface OptimizationState {
  isRunning: boolean;
  progress: number;
  message: string;
  result: OptimizationResult | null;
  error: string | null;
}

export const useSolarSimulation = (
  panels: SolarPanel[],
  latitude: number,
  longitude: number
) => {
  const [simulationState, setSimulationState] = useState<SimulationState>({
    currentTime: new Date(),
    solarPosition: null,
    shadowInfos: [],
    isRunning: false,
    playSpeed: 1,
    sunrise: null,
    sunset: null
  });

  const [terrainData, setTerrainData] = useState<TerrainPoint[]>([]);
  const animationRef = useRef<number | null>(null);
  const lastUpdateRef = useRef<number>(0);

  useEffect(() => {
    const loadTerrainData = async () => {
      const points = [
        { lat: latitude - 0.02, lng: longitude - 0.02 },
        { lat: latitude - 0.02, lng: longitude },
        { lat: latitude - 0.02, lng: longitude + 0.02 },
        { lat: latitude, lng: longitude - 0.02 },
        { lat: latitude, lng: longitude },
        { lat: latitude, lng: longitude + 0.02 },
        { lat: latitude + 0.02, lng: longitude - 0.02 },
        { lat: latitude + 0.02, lng: longitude },
        { lat: latitude + 0.02, lng: longitude + 0.02 },
      ];
      
      const data = await elevationService.getElevationForPoints(points);
      setTerrainData(data);
    };

    loadTerrainData();
  }, [latitude, longitude]);

  const updateSimulation = useCallback((time: Date) => {
    const solarPos = calculateSolarPosition(time, latitude, longitude);
    const { sunrise, sunset } = getSunriseSunset(time, latitude, longitude);
    
    const shadows = calculateShadowMatrix(panels, solarPos, terrainData);

    setSimulationState(prev => ({
      ...prev,
      currentTime: time,
      solarPosition: solarPos,
      shadowInfos: shadows,
      sunrise,
      sunset
    }));
  }, [panels, latitude, longitude, terrainData]);

  const setTime = useCallback((time: Date) => {
    updateSimulation(time);
  }, [updateSimulation]);

  const togglePlay = useCallback(() => {
    setSimulationState(prev => ({ ...prev, isRunning: !prev.isRunning }));
  }, []);

  useEffect(() => {
    if (simulationState.isRunning) {
      const animate = (timestamp: number) => {
        if (timestamp - lastUpdateRef.current > 100) {
          setSimulationState(current => {
            const newTime = new Date(
              current.currentTime.getTime() + current.playSpeed * 60000
            );
            
            if (current.sunset && newTime > current.sunset) {
              return { ...current, isRunning: false, currentTime: newTime };
            }
            
            const solarPos = calculateSolarPosition(newTime, latitude, longitude);
            const shadows = calculateShadowMatrix(panels, solarPos, terrainData);
            
            lastUpdateRef.current = timestamp;
            
            return {
              ...current,
              currentTime: newTime,
              solarPosition: solarPos,
              shadowInfos: shadows
            };
          });
        }
        
        animationRef.current = requestAnimationFrame(animate);
      };
      
      lastUpdateRef.current = 0;
      animationRef.current = requestAnimationFrame(animate);
    } else {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
    }
    
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
    };
  }, [simulationState.isRunning, simulationState.playSpeed, panels, latitude, longitude, terrainData]);

  const setPlaySpeed = useCallback((speed: number) => {
    setSimulationState(prev => ({ ...prev, playSpeed: speed }));
  }, []);

  const resetToNoon = useCallback(() => {
    const noon = new Date();
    noon.setHours(12, 0, 0, 0);
    updateSimulation(noon);
  }, [updateSimulation]);

  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const initialTime = new Date();
    initialTime.setHours(10, 0, 0, 0);
    updateSimulation(initialTime);
  }, [updateSimulation]);

  const getTotalShadowPercentage = useCallback(() => {
    if (simulationState.shadowInfos.length === 0) return 0;
    const total = simulationState.shadowInfos.reduce((sum, s) => sum + s.shadowPercentage, 0);
    return total / simulationState.shadowInfos.length;
  }, [simulationState.shadowInfos]);

  const getPanelShadowById = useCallback((panelId: string) => {
    return simulationState.shadowInfos.find(s => s.panelId === panelId);
  }, [simulationState.shadowInfos]);

  return {
    ...simulationState,
    setTime,
    togglePlay,
    setPlaySpeed,
    resetToNoon,
    getTotalShadowPercentage,
    getPanelShadowById,
    terrainData
  };
};

export const useOptimization = () => {
  const [state, setState] = useState<OptimizationState>({
    isRunning: false,
    progress: 0,
    message: '',
    result: null,
    error: null
  });

  const runOptimization = useCallback(async (
    params: Parameters<typeof findOptimalTiltAsync>[0]
  ) => {
    setState({
      isRunning: true,
      progress: 0,
      message: '开始优化...',
      result: null,
      error: null
    });

    try {
      const result = await findOptimalTiltAsync(params, (progress, message) => {
        setState(prev => ({
          ...prev,
          progress,
          message
        }));
      });

      setState(prev => ({
        ...prev,
        isRunning: false,
        progress: 100,
        message: '优化完成',
        result
      }));

      return result;
    } catch (error) {
      setState(prev => ({
        ...prev,
        isRunning: false,
        progress: 0,
        message: '优化失败',
        error: error instanceof Error ? error.message : '未知错误'
      }));

      return null;
    }
  }, []);

  const resetOptimization = useCallback(() => {
    setState({
      isRunning: false,
      progress: 0,
      message: '',
      result: null,
      error: null
    });
  }, []);

  return {
    ...state,
    runOptimization,
    resetOptimization
  };
};
