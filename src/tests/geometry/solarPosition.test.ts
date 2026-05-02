import { describe, it, expect } from 'vitest';
import { calculateSolarPosition, getSunriseSunset } from '../../geometry/solarPosition';

describe('SolarPosition Module', () => {
  const latitude = 30.5728;
  const longitude = 104.0668;

  describe('calculateSolarPosition', () => {
    it('should return valid solar position for noon', () => {
      const date = new Date('2024-06-21T12:00:00Z');
      const result = calculateSolarPosition(date, latitude, longitude);

      expect(result).toHaveProperty('altitude');
      expect(result).toHaveProperty('azimuth');
      expect(typeof result.altitude).toBe('number');
      expect(typeof result.azimuth).toBe('number');
    });

    it('should return positive altitude during daytime', () => {
      const date = new Date('2024-06-21T12:00:00Z');
      const result = calculateSolarPosition(date, latitude, longitude);

      expect(result.altitude).toBeGreaterThan(0);
      expect(result.altitude).toBeLessThan(90);
    });

    it('should return altitude between -90 and 90', () => {
      const dates = [
        new Date('2024-01-01T12:00:00Z'),
        new Date('2024-06-21T12:00:00Z'),
        new Date('2024-12-21T12:00:00Z'),
      ];

      dates.forEach(date => {
        const result = calculateSolarPosition(date, latitude, longitude);
        expect(result.altitude).toBeGreaterThanOrEqual(-90);
        expect(result.altitude).toBeLessThanOrEqual(90);
      });
    });

    it('should return azimuth between 0 and 360', () => {
      const date = new Date('2024-06-21T12:00:00Z');
      const result = calculateSolarPosition(date, latitude, longitude);

      expect(result.azimuth).toBeGreaterThanOrEqual(0);
      expect(result.azimuth).toBeLessThan(360);
    });

    it('should calculate different positions for different times', () => {
      const morning = new Date('2024-06-21T02:00:00Z');
      const noon = new Date('2024-06-21T06:00:00Z');
      const evening = new Date('2024-06-21T22:00:00Z');

      const morningPos = calculateSolarPosition(morning, latitude, longitude);
      const noonPos = calculateSolarPosition(noon, latitude, longitude);
      const eveningPos = calculateSolarPosition(evening, latitude, longitude);

      expect(morningPos.altitude).not.toBe(noonPos.altitude);
      expect(noonPos.altitude).not.toBe(eveningPos.altitude);
    });

    it('should handle summer solstice (highest altitude for northern hemisphere)', () => {
      const summer = new Date('2024-06-21T12:00:00Z');
      const winter = new Date('2024-12-21T12:00:00Z');

      const summerPos = calculateSolarPosition(summer, latitude, longitude);
      const winterPos = calculateSolarPosition(winter, latitude, longitude);

      expect(summerPos.altitude).toBeGreaterThan(winterPos.altitude);
    });
  });

  describe('getSunriseSunset', () => {
    it('should return valid sunrise and sunset times', () => {
      const date = new Date('2024-06-21');
      const result = getSunriseSunset(date, latitude, longitude);

      expect(result).toHaveProperty('sunrise');
      expect(result).toHaveProperty('sunset');
      expect(result.sunrise).toBeInstanceOf(Date);
      expect(result.sunset).toBeInstanceOf(Date);
    });

    it('should return sunset after sunrise', () => {
      const date = new Date('2024-06-21');
      const result = getSunriseSunset(date, latitude, longitude);

      expect(result.sunset.getTime()).toBeGreaterThan(result.sunrise.getTime());
    });

    it('should handle different seasons', () => {
      const summer = new Date('2024-06-21');
      const winter = new Date('2024-12-21');

      const summerTimes = getSunriseSunset(summer, latitude, longitude);
      const winterTimes = getSunriseSunset(winter, latitude, longitude);

      const summerDaylight = summerTimes.sunset.getTime() - summerTimes.sunrise.getTime();
      const winterDaylight = winterTimes.sunset.getTime() - winterTimes.sunrise.getTime();

      expect(summerDaylight).toBeGreaterThan(winterDaylight);
    });

    it('should return reasonable daylight hours', () => {
      const date = new Date('2024-06-21');
      const result = getSunriseSunset(date, latitude, longitude);

      const daylightHours = (result.sunset.getTime() - result.sunrise.getTime()) / (1000 * 60 * 60);

      expect(daylightHours).toBeGreaterThan(8);
      expect(daylightHours).toBeLessThan(18);
    });
  });

  describe('Integration: Solar Position Throughout Day', () => {
    it('should show different altitude at different times', () => {
      const morning = new Date('2024-06-21T02:00:00Z');
      const noon = new Date('2024-06-21T06:00:00Z');

      const morningPos = calculateSolarPosition(morning, latitude, longitude);
      const noonPos = calculateSolarPosition(noon, latitude, longitude);

      expect(morningPos.altitude).not.toBe(noonPos.altitude);
    });

    it('should have higher altitude closer to solar noon', () => {
      const beforeSolarNoon = new Date('2024-06-21T03:00:00Z');
      const atSolarNoon = new Date('2024-06-21T06:00:00Z');

      const beforePos = calculateSolarPosition(beforeSolarNoon, latitude, longitude);
      const noonPos = calculateSolarPosition(atSolarNoon, latitude, longitude);

      expect(noonPos.altitude).toBeGreaterThan(beforePos.altitude);
    });
  });
});
