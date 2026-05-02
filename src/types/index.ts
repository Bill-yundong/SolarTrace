export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface SolarPanel {
  id: string;
  position: Vector3;
  width: number;
  height: number;
  tilt: number;
  azimuth: number;
  efficiency: number;
}

export interface TerrainPoint {
  lat: number;
  lng: number;
  elevation: number;
}

export interface SolarPosition {
  altitude: number;
  azimuth: number;
}

export interface ShadowInfo {
  panelId: string;
  shadowPercentage: number;
  shadowStartTime: string;
  shadowEndTime: string;
  shadowIntensity: number;
}

export interface WeatherData {
  id: string;
  date: string;
  lat: number;
  lng: number;
  solarRadiation: number;
  temperature: number;
  cloudCover: number;
  windSpeed: number;
  timestamp: number;
}

export interface OptimizationResult {
  optimalTilt: number;
  optimalAzimuth: number;
  expectedGain: number;
  confidence: number;
  analysisTime: number;
}

export interface ArrayConfiguration {
  panels: SolarPanel[];
  spacing: number;
  rows: number;
  columns: number;
}

export interface SimulationParams {
  latitude: number;
  longitude: number;
  date: Date;
  timeInterval: number;
  terrainData: TerrainPoint[];
}
