import { describe, it, expect } from 'vitest';
import { calculateShadowMatrix } from '../../geometry/shadowCalculation';
import type { SolarPanel, SolarPosition, TerrainPoint } from '../../types';

describe('ShadowCalculation Module', () => {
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

  const createNoonSolarPosition = (): SolarPosition => ({
    altitude: 80,
    azimuth: 180
  });

  const createLowSunPosition = (): SolarPosition => ({
    altitude: 20,
    azimuth: 180
  });

  const createTerrainPoints = (): TerrainPoint[] => [
    { lat: 30.57, lng: 104.06, elevation: 500 },
    { lat: 30.58, lng: 104.07, elevation: 510 }
  ];

  describe('calculateShadowMatrix', () => {
    it('should return array of shadow info for each panel', () => {
      const panels = createTestPanels();
      const solarPos = createNoonSolarPosition();
      const terrain = createTerrainPoints();

      const result = calculateShadowMatrix(panels, solarPos, terrain);

      expect(result).toHaveLength(panels.length);
      result.forEach(info => {
        expect(info).toHaveProperty('panelId');
        expect(info).toHaveProperty('shadowPercentage');
        expect(info).toHaveProperty('shadowIntensity');
        expect(info).toHaveProperty('shadowStartTime');
        expect(info).toHaveProperty('shadowEndTime');
      });
    });

    it('should return shadow percentage between 0 and 100', () => {
      const panels = createTestPanels();
      const solarPos = createNoonSolarPosition();
      const terrain: TerrainPoint[] = [];

      const result = calculateShadowMatrix(panels, solarPos, terrain);

      result.forEach(info => {
        expect(info.shadowPercentage).toBeGreaterThanOrEqual(0);
        expect(info.shadowPercentage).toBeLessThanOrEqual(100);
      });
    });

    it('should handle empty panels array', () => {
      const panels: SolarPanel[] = [];
      const solarPos = createNoonSolarPosition();
      const terrain = createTerrainPoints();

      const result = calculateShadowMatrix(panels, solarPos, terrain);

      expect(result).toEqual([]);
    });

    it('should handle single panel', () => {
      const panels = [createTestPanels()[0]];
      const solarPos = createNoonSolarPosition();
      const terrain: TerrainPoint[] = [];

      const result = calculateShadowMatrix(panels, solarPos, terrain);

      expect(result).toHaveLength(1);
      expect(result[0].panelId).toBe('panel_0_0');
    });

    it('should calculate higher shadow for low sun', () => {
      const panels = createTestPanels();
      const highSun = createNoonSolarPosition();
      const lowSun = createLowSunPosition();
      const terrain: TerrainPoint[] = [];

      const highSunResult = calculateShadowMatrix(panels, highSun, terrain);
      const lowSunResult = calculateShadowMatrix(panels, lowSun, terrain);

      const highSunAvg = highSunResult.reduce((sum, r) => sum + r.shadowPercentage, 0) / highSunResult.length;
      const lowSunAvg = lowSunResult.reduce((sum, r) => sum + r.shadowPercentage, 0) / lowSunResult.length;

      expect(lowSunAvg).toBeGreaterThanOrEqual(highSunAvg);
    });

    it('should include terrain shadow effect', () => {
      const panels = createTestPanels();
      const solarPos = createLowSunPosition();

      const withoutTerrain = calculateShadowMatrix(panels, solarPos, []);
      const withTerrain = calculateShadowMatrix(panels, solarPos, createTerrainPoints());

      const withoutTerrainAvg = withoutTerrain.reduce((sum, r) => sum + r.shadowPercentage, 0) / withoutTerrain.length;
      const withTerrainAvg = withTerrain.reduce((sum, r) => sum + r.shadowPercentage, 0) / withTerrain.length;

      expect(withTerrainAvg).toBeGreaterThanOrEqual(withoutTerrainAvg);
    });

    it('should handle zero sun altitude', () => {
      const panels = createTestPanels();
      const solarPos: SolarPosition = { altitude: 0, azimuth: 180 };

      const result = calculateShadowMatrix(panels, solarPos, []);

      result.forEach(info => {
        expect(info.shadowPercentage).toBeGreaterThanOrEqual(0);
      });
    });
  });
});
