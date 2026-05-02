import type { SolarPosition } from '../types';
import { degToRad, radToDeg } from './vector3';

export const calculateSolarPosition = (
  date: Date,
  latitude: number,
  longitude: number
): SolarPosition => {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const hour = date.getUTCHours();
  const minute = date.getUTCMinutes();
  const second = date.getUTCSeconds();

  const decimalHour = hour + minute / 60 + second / 3600;

  const jd = julianDay(year, month, day, decimalHour);
  const jc = (jd - 2451545.0) / 36525.0;

  const geomMeanLongSun = (280.46646 + jc * (36000.76983 + jc * 0.0003032)) % 360;
  const geomMeanAnomSun = 357.52911 + jc * (35999.05029 - 0.0001537 * jc);

  const sunEqOfCenter = 
    Math.sin(degToRad(geomMeanAnomSun)) * (1.914602 - jc * (0.004817 + 0.000014 * jc)) +
    Math.sin(degToRad(2 * geomMeanAnomSun)) * (0.019993 - 0.000101 * jc) +
    Math.sin(degToRad(3 * geomMeanAnomSun)) * 0.000289;

  const sunTrueLong = geomMeanLongSun + sunEqOfCenter;

  const omega = 125.04 - 1934.136 * jc;
  const lambda = sunTrueLong - 0.00569 - 0.00478 * Math.sin(degToRad(omega));
  const epsilon = 23 + (26 + ((21.448 - jc * (46.815 + jc * (0.00059 - jc * 0.001813)))) / 60) / 60;
  const epsilonCorrected = epsilon + 0.00256 * Math.cos(degToRad(omega));

  const declination = calculateDeclination(lambda, epsilonCorrected);

  const varY = Math.tan(degToRad(epsilonCorrected / 2)) * Math.tan(degToRad(epsilonCorrected / 2));

  const eqTime = 4 * radToDeg(
    varY * Math.sin(2 * degToRad(geomMeanLongSun)) -
    2 * 0.0167086 * Math.sin(degToRad(geomMeanAnomSun)) +
    4 * 0.0167086 * varY * Math.sin(degToRad(geomMeanAnomSun)) * Math.cos(2 * degToRad(geomMeanLongSun)) -
    0.5 * varY * varY * Math.sin(4 * degToRad(geomMeanLongSun)) -
    1.25 * 0.0167086 * 0.0167086 * Math.sin(2 * degToRad(geomMeanAnomSun))
  );

  const trueSolarTime = (decimalHour * 60 + eqTime + 4 * longitude) % 1440;

  let hourAngle = trueSolarTime / 4 - 180;
  if (hourAngle < -180) {
    hourAngle += 360;
  }

  const solarZenithAngle = radToDeg(
    Math.acos(
      Math.sin(degToRad(latitude)) * Math.sin(degToRad(declination)) +
      Math.cos(degToRad(latitude)) * Math.cos(degToRad(declination)) * Math.cos(degToRad(hourAngle))
    )
  );

  const solarAltitude = 90 - solarZenithAngle;

  let solarAzimuth;
  if (hourAngle > 0) {
    solarAzimuth = (
      radToDeg(
        Math.acos(
          ((Math.sin(degToRad(latitude)) * Math.cos(degToRad(solarZenithAngle))) -
            Math.sin(degToRad(declination))) /
          (Math.cos(degToRad(latitude)) * Math.sin(degToRad(solarZenithAngle)))
        )
      ) + 180
    ) % 360;
  } else {
    solarAzimuth = (
      540 -
      radToDeg(
        Math.acos(
          ((Math.sin(degToRad(latitude)) * Math.cos(degToRad(solarZenithAngle))) -
            Math.sin(degToRad(declination))) /
          (Math.cos(degToRad(latitude)) * Math.sin(degToRad(solarZenithAngle)))
        )
      )
    ) % 360;
  }

  return {
    altitude: solarAltitude,
    azimuth: solarAzimuth
  };
};

const julianDay = (year: number, month: number, day: number, hour: number): number => {
  if (month <= 2) {
    year -= 1;
    month += 12;
  }
  const A = Math.floor(year / 100);
  const B = 2 - A + Math.floor(A / 4);
  return (
    Math.floor(365.25 * (year + 4716)) +
    Math.floor(30.6001 * (month + 1)) +
    day +
    hour / 24 +
    B -
    1524.5
  );
};

const calculateDeclination = (lambda: number, epsilon: number): number => {
  return radToDeg(
    Math.asin(
      Math.sin(degToRad(epsilon)) * Math.sin(degToRad(lambda))
    )
  );
};

export const getSunriseSunset = (
  date: Date,
  latitude: number,
  longitude: number
): { sunrise: Date; sunset: Date } => {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();

  const jc = (julianDay(year, month, day, 12) - 2451545.0) / 36525.0;

  const geomMeanLongSun = (280.46646 + jc * (36000.76983 + jc * 0.0003032)) % 360;
  const geomMeanAnomSun = 357.52911 + jc * (35999.05029 - 0.0001537 * jc);

  const sunEqOfCenter = 
    Math.sin(degToRad(geomMeanAnomSun)) * (1.914602 - jc * (0.004817 + 0.000014 * jc)) +
    Math.sin(degToRad(2 * geomMeanAnomSun)) * (0.019993 - 0.000101 * jc);

  const sunTrueLong = geomMeanLongSun + sunEqOfCenter;

  const omega = 125.04 - 1934.136 * jc;
  const lambda = sunTrueLong - 0.00569 - 0.00478 * Math.sin(degToRad(omega));
  const epsilon = 23 + (26 + ((21.448 - jc * (46.815 + jc * (0.00059 - jc * 0.001813)))) / 60) / 60;
  const epsilonCorrected = epsilon + 0.00256 * Math.cos(degToRad(omega));

  const declination = calculateDeclination(lambda, epsilonCorrected);

  const hourAngle = radToDeg(
    Math.acos(
      Math.cos(degToRad(90.833)) /
        (Math.cos(degToRad(latitude)) * Math.cos(degToRad(declination))) -
        Math.tan(degToRad(latitude)) * Math.tan(degToRad(declination))
    )
  );

  const varY = Math.tan(degToRad(epsilonCorrected / 2)) * Math.tan(degToRad(epsilonCorrected / 2));

  const eqTime = 4 * radToDeg(
    varY * Math.sin(2 * degToRad(geomMeanLongSun)) -
    2 * 0.0167086 * Math.sin(degToRad(geomMeanAnomSun)) +
    4 * 0.0167086 * varY * Math.sin(degToRad(geomMeanAnomSun)) * Math.cos(2 * degToRad(geomMeanLongSun)) -
    0.5 * varY * varY * Math.sin(4 * degToRad(geomMeanLongSun))
  );

  const solarNoonLst = (720 - 4 * longitude - eqTime) / 1440;
  const sunriseTimeLst = solarNoonLst - (hourAngle * 4) / 1440;
  const sunsetTimeLst = solarNoonLst + (hourAngle * 4) / 1440;

  const sunrise = new Date(Date.UTC(year, month - 1, day));
  sunrise.setUTCHours(sunriseTimeLst * 24);

  const sunset = new Date(Date.UTC(year, month - 1, day));
  sunset.setUTCHours(sunsetTimeLst * 24);

  return { sunrise, sunset };
};
