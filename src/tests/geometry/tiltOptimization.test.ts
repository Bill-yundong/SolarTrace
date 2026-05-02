import { describe, it, expect, vi } from 'vitest';
import { findOptimalTiltAsync } from '../../geometry/tiltOptimization';
import type { SolarPanel, WeatherData, TerrainPoint } from '../../types';

describe('TiltOptimization Module', () => {
  const createTestPanels = (): SolarPanel[] => [
    {
      id: 'panel_0_0',
      position: { x: 0, y: 0, z: 0 },
      width: 2,
      height: 1,
      tilt: 30,
      azimuth: 180,
      efficiency: 0.22
    },
    {
      id: 'panel_0_1',
      position: { x: 4, y: 0, z: 0 },
      width: 2,
      height: 1,
      tilt: 30,
      azimuth: 180,
      efficiency: 0.22
    }
  ];

  const createMockWeatherData = (): WeatherData[] => {
    const data: WeatherData[] = [];
    for (let i = 0; i < 30; i++) {
      const date = new Date();
      date.setDate(date.getDate() + i);
      data.push({
        id: `weather_${i}`,
        date: date.toISOString().split('T')[0],
        lat: 30.5728,
        lng: 104.0668,
        solarRadiation: 400 + Math.random() * 300,
        temperature: 15 + Math.random() * 15,
        cloudCover: Math.random() * 50,
        windSpeed: Math.random() * 10,
        timestamp: date.getTime()
      });
    }
    return data;
  };

  const createTerrainPoints = (): TerrainPoint[] => [
    { lat: 30.57, lng: 104.06, elevation: 500 },
    { lat: 30.58, lng: 104.07, elevation: 510 }
  ];

  describe('findOptimalTiltAsync', () => {
    it('should return optimization result with valid properties', async () => {
      const params = {
        latitude: 30.5728,
        longitude: 104.0668,
        elevation: 500,
        panels: createTestPanels(),
        weatherData: createMockWeatherData(),
        terrainPoints: createTerrainPoints()
      };

      const result = await findOptimalTiltAsync(params);

      expect(result).toHaveProperty('optimalTilt');
      expect(result).toHaveProperty('optimalAzimuth');
      expect(result).toHaveProperty('expectedGain');
      expect(result).toHaveProperty('confidence');
      expect(result).toHaveProperty('analysisTime');
    });

    it('should return tilt between 0 and 90 degrees', async () => {
      const params = {
        latitude: 30.5728,
        longitude: 104.0668,
        elevation: 500,
        panels: createTestPanels(),
        weatherData: createMockWeatherData(),
        terrainPoints: createTerrainPoints()
      };

      const result = await findOptimalTiltAsync(params);

      expect(result.optimalTilt).toBeGreaterThanOrEqual(0);
      expect(result.optimalTilt).toBeLessThanOrEqual(90);
    });

    it('should return azimuth between 0 and 360 degrees', async () => {
      const params = {
        latitude: 30.5728,
        longitude: 104.0668,
        elevation: 500,
        panels: createTestPanels(),
        weatherData: createMockWeatherData(),
        terrainPoints: createTerrainPoints()
      };

      const result = await findOptimalTiltAsync(params);

      expect(result.optimalAzimuth).toBeGreaterThanOrEqual(0);
      expect(result.optimalAzimuth).toBeLessThan(360);
    });

    it('should return expected gain as a number', async () => {
      const params = {
        latitude: 30.5728,
        longitude: 104.0668,
        elevation: 500,
        panels: createTestPanels(),
        weatherData: createMockWeatherData(),
        terrainPoints: createTerrainPoints()
      };

      const result = await findOptimalTiltAsync(params);

      expect(typeof result.expectedGain).toBe('number');
    });

    it('should return confidence as a positive number', async () => {
      const params = {
        latitude: 30.5728,
        longitude: 104.0668,
        elevation: 500,
        panels: createTestPanels(),
        weatherData: createMockWeatherData(),
        terrainPoints: createTerrainPoints()
      };

      const result = await findOptimalTiltAsync(params);

      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should call onProgress callback', async () => {
      const params = {
        latitude: 30.5728,
        longitude: 104.0668,
        elevation: 500,
        panels: createTestPanels(),
        weatherData: createMockWeatherData(),
        terrainPoints: createTerrainPoints()
      };

      const progressCallback = vi.fn();
      await findOptimalTiltAsync(params, progressCallback);

      expect(progressCallback).toHaveBeenCalled();
    });

    it('should handle empty weather data', async () => {
      const params = {
        latitude: 30.5728,
        longitude: 104.0668,
        elevation: 500,
        panels: createTestPanels(),
        weatherData: [],
        terrainPoints: createTerrainPoints()
      };

      const result = await findOptimalTiltAsync(params);

      expect(result.optimalTilt).toBeGreaterThanOrEqual(0);
      expect(result.optimalTilt).toBeLessThanOrEqual(90);
    });

    it('should return positive analysis time', async () => {
      const params = {
        latitude: 30.5728,
        longitude: 104.0668,
        elevation: 500,
        panels: createTestPanels(),
        weatherData: createMockWeatherData(),
        terrainPoints: createTerrainPoints()
      };

      const result = await findOptimalTiltAsync(params);

      expect(result.analysisTime).toBeGreaterThan(0);
    });
  });
});
