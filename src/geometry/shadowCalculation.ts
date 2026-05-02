import type { Vector3, SolarPanel, SolarPosition, ShadowInfo, TerrainPoint } from '../types';
import { vec3, degToRad } from './vector3';

export const calculateShadowMatrix = (
  panels: SolarPanel[],
  solarPosition: SolarPosition,
  terrainPoints: TerrainPoint[]
): ShadowInfo[] => {
  const shadowInfos: ShadowInfo[] = [];
  
  panels.forEach((panel, index) => {
    const shadowPercentage = calculatePanelShadowPercentage(
      panel,
      panels.filter((_, i) => i !== index),
      solarPosition,
      terrainPoints
    );
    
    const { startTime, endTime } = estimateShadowTimeWindow(panel, solarPosition);
    
    shadowInfos.push({
      panelId: panel.id,
      shadowPercentage,
      shadowStartTime: startTime,
      shadowEndTime: endTime,
      shadowIntensity: calculateShadowIntensity(shadowPercentage, solarPosition.altitude)
    });
  });
  
  return shadowInfos;
};

export const calculatePanelShadowPercentage = (
  targetPanel: SolarPanel,
  otherPanels: SolarPanel[],
  solarPosition: SolarPosition,
  terrainPoints: TerrainPoint[]
): number => {
  if (solarPosition.altitude <= 0) return 100;
  
  const sunDirection = calculateSunDirection(solarPosition);
  
  const panelCorners = getPanelCorners(targetPanel);
  
  let totalShadowArea = 0;
  
  otherPanels.forEach(obstaclePanel => {
    const shadowArea = calculateShadowFromPanel(
      targetPanel,
      obstaclePanel,
      sunDirection,
      panelCorners
    );
    totalShadowArea += shadowArea;
  });
  
  const terrainShadow = calculateTerrainShadow(
    targetPanel,
    sunDirection,
    terrainPoints
  );
  
  totalShadowArea += terrainShadow;
  
  const panelArea = targetPanel.width * targetPanel.height;
  const shadowPercentage = Math.min(100, (totalShadowArea / panelArea) * 100);
  
  return Math.max(0, shadowPercentage);
};

export const calculateSunDirection = (solarPosition: SolarPosition): Vector3 => {
  const altitudeRad = degToRad(solarPosition.altitude);
  const azimuthRad = degToRad(solarPosition.azimuth - 180);
  
  return {
    x: Math.cos(altitudeRad) * Math.sin(azimuthRad),
    y: Math.sin(altitudeRad),
    z: Math.cos(altitudeRad) * Math.cos(azimuthRad)
  };
};

export const getPanelCorners = (panel: SolarPanel): Vector3[] => {
  const tiltRad = degToRad(panel.tilt);
  const azimuthRad = degToRad(panel.azimuth);
  
  const halfWidth = panel.width / 2;
  const halfHeight = panel.height / 2;
  
  const corners: Vector3[] = [];
  
  const localCorners: Vector3[] = [
    { x: -halfWidth, y: 0, z: -halfHeight },
    { x: halfWidth, y: 0, z: -halfHeight },
    { x: halfWidth, y: 0, z: halfHeight },
    { x: -halfWidth, y: 0, z: halfHeight }
  ];
  
  localCorners.forEach(corner => {
    let transformed = { ...corner };
    transformed = vec3.rotateX(transformed, tiltRad);
    transformed = vec3.rotateY(transformed, azimuthRad);
    transformed = vec3.add(transformed, panel.position);
    corners.push(transformed);
  });
  
  return corners;
};

const calculateShadowFromPanel = (
  _targetPanel: SolarPanel,
  obstaclePanel: SolarPanel,
  sunDirection: Vector3,
  targetCorners: Vector3[]
): number => {
  const obstacleCorners = getPanelCorners(obstaclePanel);
  
  const shadowProjection = projectShadow(obstacleCorners, sunDirection);
  
  const intersectionArea = calculatePolygonIntersection(
    targetCorners,
    shadowProjection
  );
  
  return intersectionArea;
};

const projectShadow = (corners: Vector3[], sunDirection: Vector3): Vector3[] => {
  const normalizedSunDir = vec3.normalize(sunDirection);
  
  return corners.map(corner => {
    const t = -corner.y / normalizedSunDir.y;
    if (t <= 0) return corner;
    
    return {
      x: corner.x + normalizedSunDir.x * t,
      y: 0,
      z: corner.z + normalizedSunDir.z * t
    };
  });
};

const calculatePolygonIntersection = (poly1: Vector3[], poly2: Vector3[]): number => {
  const poly12D = poly1.map(v => ({ x: v.x, y: v.z }));
  const poly22D = poly2.map(v => ({ x: v.x, y: v.z }));
  
  const intersection = sutherlandHodgman(poly12D, poly22D);
  
  if (intersection.length < 3) return 0;
  
  return calculatePolygonArea(intersection);
};

type Point2D = { x: number; y: number };

const sutherlandHodgman = (subjectPoly: Point2D[], clipPoly: Point2D[]): Point2D[] => {
  let outputList = subjectPoly;
  
  for (let i = 0; i < clipPoly.length; i++) {
    const inputList = outputList;
    outputList = [];
    
    if (inputList.length === 0) break;
    
    const clipEdgeStart = clipPoly[i];
    const clipEdgeEnd = clipPoly[(i + 1) % clipPoly.length];
    
    for (let j = 0; j < inputList.length; j++) {
      const currentPoint = inputList[j];
      const prevPoint = inputList[(j + inputList.length - 1) % inputList.length];
      
      if (isInside(currentPoint, clipEdgeStart, clipEdgeEnd)) {
        if (!isInside(prevPoint, clipEdgeStart, clipEdgeEnd)) {
          const intersection = computeIntersection(prevPoint, currentPoint, clipEdgeStart, clipEdgeEnd);
          outputList.push(intersection);
        }
        outputList.push(currentPoint);
      } else if (isInside(prevPoint, clipEdgeStart, clipEdgeEnd)) {
        const intersection = computeIntersection(prevPoint, currentPoint, clipEdgeStart, clipEdgeEnd);
        outputList.push(intersection);
      }
    }
  }
  
  return outputList;
};

const isInside = (point: Point2D, edgeStart: Point2D, edgeEnd: Point2D): boolean => {
  return (
    (edgeEnd.x - edgeStart.x) * (point.y - edgeStart.y) -
    (edgeEnd.y - edgeStart.y) * (point.x - edgeStart.x)
  ) >= 0;
};

const computeIntersection = (
  point1: Point2D,
  point2: Point2D,
  edgeStart: Point2D,
  edgeEnd: Point2D
): Point2D => {
  const dc = { x: edgeStart.x - edgeEnd.x, y: edgeStart.y - edgeEnd.y };
  const dp = { x: point1.x - point2.x, y: point1.y - point2.y };
  const n1 = edgeStart.x * edgeEnd.y - edgeStart.y * edgeEnd.x;
  const n2 = point1.x * point2.y - point1.y * point2.x;
  const n3 = 1.0 / (dc.x * dp.y - dc.y * dp.x);
  
  return {
    x: (n1 * dp.x - n2 * dc.x) * n3,
    y: (n1 * dp.y - n2 * dc.y) * n3
  };
};

const calculatePolygonArea = (points: Point2D[]): number => {
  let area = 0;
  const n = points.length;
  
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    area += points[i].x * points[j].y;
    area -= points[j].x * points[i].y;
  }
  
  return Math.abs(area / 2);
};

const calculateTerrainShadow = (
  panel: SolarPanel,
  sunDirection: Vector3,
  terrainPoints: TerrainPoint[]
): number => {
  if (terrainPoints.length === 0) return 0;
  
  const panelCenter = panel.position;
  
  const nearbyTerrain = terrainPoints.filter(point => {
    const dx = point.lat - panelCenter.x;
    const dz = point.lng - panelCenter.z;
    const distance = Math.sqrt(dx * dx + dz * dz);
    return distance < 500;
  });
  
  if (nearbyTerrain.length === 0) return 0;
  
  const maxElevation = Math.max(...nearbyTerrain.map(p => p.elevation));
  const panelElevation = panel.position.y;
  
  const elevationDiff = maxElevation - panelElevation;
  
  if (elevationDiff <= 0) return 0;
  
  const sunAltitude = Math.asin(sunDirection.y);
  const shadowDistance = elevationDiff / Math.tan(sunAltitude);
  
  const avgDistance = nearbyTerrain.reduce((sum, p) => {
    const dx = p.lat - panelCenter.x;
    const dz = p.lng - panelCenter.z;
    return sum + Math.sqrt(dx * dx + dz * dz);
  }, 0) / nearbyTerrain.length;
  
  if (avgDistance > shadowDistance) return 0;
  
  const panelArea = panel.width * panel.height;
  const shadowFactor = Math.min(0.5, elevationDiff / 100);
  
  return panelArea * shadowFactor;
};

const estimateShadowTimeWindow = (
  _panel: SolarPanel,
  solarPosition: SolarPosition
): { startTime: string; endTime: string } => {
  const currentHour = new Date().getHours();
  
  let startTime = '06:00';
  let endTime = '18:00';
  
  if (solarPosition.altitude > 45) {
    startTime = `${currentHour - 1}:00`;
    endTime = `${currentHour + 1}:00`;
  } else if (solarPosition.altitude > 20) {
    startTime = `${currentHour - 2}:00`;
    endTime = `${currentHour + 2}:00`;
  }
  
  return { startTime, endTime };
};

const calculateShadowIntensity = (shadowPercentage: number, sunAltitude: number): number => {
  const altitudeFactor = Math.max(0, Math.min(1, sunAltitude / 90));
  const intensity = shadowPercentage * (0.5 + 0.5 * altitudeFactor);
  return Math.round(intensity * 10) / 10;
};
