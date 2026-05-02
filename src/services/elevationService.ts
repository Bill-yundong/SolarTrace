import type { TerrainPoint } from '../types';

export interface ElevationRequest {
  locations: { lat: number; lng: number }[];
}

export interface ElevationResponse {
  results: {
    elevation: number;
    location: { lat: number; lng: number };
    resolution: number;
  }[];
  status: string;
}

export interface Bounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface GridParams {
  bounds: Bounds;
  resolution: number;
}

class ElevationService {
  private apiKey: string | null = null;
  private cache: Map<string, TerrainPoint[]> = new Map();
  private mockMode = true;

  constructor() {
    this.apiKey = import.meta.env.VITE_ELEVATION_API_KEY || null;
    if (!this.apiKey) {
      console.warn('Elevation API key not found, using mock data mode');
    }
  }

  setApiKey(key: string): void {
    this.apiKey = key;
    this.mockMode = false;
  }

  async getElevationForPoints(
    points: { lat: number; lng: number }[]
  ): Promise<TerrainPoint[]> {
    const cacheKey = this.generateCacheKey(points);
    
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    let terrainPoints: TerrainPoint[];

    if (this.mockMode || !this.apiKey) {
      terrainPoints = this.generateMockElevationData(points);
    } else {
      terrainPoints = await this.fetchFromElevationAPI(points);
    }

    this.cache.set(cacheKey, terrainPoints);
    return terrainPoints;
  }

  async getElevationGrid(params: GridParams): Promise<TerrainPoint[]> {
    const { bounds, resolution } = params;
    
    const latSteps = Math.ceil((bounds.north - bounds.south) / resolution) + 1;
    const lngSteps = Math.ceil((bounds.east - bounds.west) / resolution) + 1;
    
    const points: { lat: number; lng: number }[] = [];
    
    for (let i = 0; i < latSteps; i++) {
      for (let j = 0; j < lngSteps; j++) {
        points.push({
          lat: bounds.south + i * resolution,
          lng: bounds.west + j * resolution
        });
      }
    }

    return this.getElevationForPoints(points);
  }

  private async fetchFromElevationAPI(
    points: { lat: number; lng: number }[]
  ): Promise<TerrainPoint[]> {
    const locationsParam = points.map(p => `${p.lat},${p.lng}`).join('|');
    const url = `https://maps.googleapis.com/maps/api/elevation/json?locations=${encodeURIComponent(locationsParam)}&key=${this.apiKey}`;

    try {
      const response = await fetch(url);
      const data: ElevationResponse = await response.json();

      if (data.status !== 'OK') {
        throw new Error(`Elevation API error: ${data.status}`);
      }

      return data.results.map(r => ({
        lat: r.location.lat,
        lng: r.location.lng,
        elevation: r.elevation
      }));
    } catch (error) {
      console.warn('Failed to fetch elevation data, using mock data:', error);
      return this.generateMockElevationData(points);
    }
  }

  private generateMockElevationData(
    points: { lat: number; lng: number }[]
  ): TerrainPoint[] {
    return points.map(point => {
      const baseElevation = 50;
      const noise = this.perlinNoise(point.lat, point.lng) * 100;
      const hillEffect = this.generateHills(point.lat, point.lng) * 50;
      
      return {
        lat: point.lat,
        lng: point.lng,
        elevation: Math.max(0, baseElevation + noise + hillEffect)
      };
    });
  }

  private perlinNoise(x: number, y: number): number {
    const seed = 42;
    const n = Math.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453;
    return (n - Math.floor(n)) * 2 - 1;
  }

  private generateHills(lat: number, lng: number): number {
    const hill1 = Math.exp(-Math.pow(lat - 30.5, 2) / 0.01 - Math.pow(lng - 104.0, 2) / 0.01);
    const hill2 = Math.exp(-Math.pow(lat - 30.6, 2) / 0.005 - Math.pow(lng - 104.1, 2) / 0.005);
    const hill3 = Math.exp(-Math.pow(lat - 30.4, 2) / 0.008 - Math.pow(lng - 103.9, 2) / 0.008);
    
    return (hill1 + hill2 * 0.8 + hill3 * 0.6) * 3;
  }

  private generateCacheKey(points: { lat: number; lng: number }[]): string {
    const sorted = [...points].sort((a, b) => {
      if (a.lat !== b.lat) return a.lat - b.lat;
      return a.lng - b.lng;
    });
    return sorted.map(p => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`).join('|');
  }

  clearCache(): void {
    this.cache.clear();
  }

  async getTerrainProfile(
    start: { lat: number; lng: number },
    end: { lat: number; lng: number },
    numSamples: number = 50
  ): Promise<TerrainPoint[]> {
    const points: { lat: number; lng: number }[] = [];
    
    for (let i = 0; i <= numSamples; i++) {
      const t = i / numSamples;
      points.push({
        lat: start.lat + (end.lat - start.lat) * t,
        lng: start.lng + (end.lng - start.lng) * t
      });
    }

    return this.getElevationForPoints(points);
  }
}

export const elevationService = new ElevationService();

export const calculateTerrainSlope = (
  terrainPoints: TerrainPoint[],
  centerLat: number,
  centerLng: number
): { slope: number; aspect: number } => {
  const nearbyPoints = terrainPoints.filter(p => {
    const latDiff = Math.abs(p.lat - centerLat);
    const lngDiff = Math.abs(p.lng - centerLng);
    return latDiff < 0.01 && lngDiff < 0.01;
  });

  if (nearbyPoints.length < 3) {
    return { slope: 0, aspect: 180 };
  }

  let sumDzDx = 0;
  let sumDzDy = 0;
  let count = 0;

  const centerPoint = nearbyPoints.find(p => 
    Math.abs(p.lat - centerLat) < 0.001 && Math.abs(p.lng - centerLng) < 0.001
  ) || nearbyPoints[0];

  nearbyPoints.forEach(point => {
    if (point === centerPoint) return;

    const dx = (point.lng - centerPoint.lng) * 111000 * Math.cos(centerLat * Math.PI / 180);
    const dy = (point.lat - centerPoint.lat) * 111000;
    const dz = point.elevation - centerPoint.elevation;

    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance > 0) {
      sumDzDx += (dz / distance) * (dx / distance);
      sumDzDy += (dz / distance) * (dy / distance);
      count++;
    }
  });

  if (count === 0) {
    return { slope: 0, aspect: 180 };
  }

  const avgDzDx = sumDzDx / count;
  const avgDzDy = sumDzDy / count;

  const slope = Math.atan(Math.sqrt(avgDzDx * avgDzDx + avgDzDy * avgDzDy)) * (180 / Math.PI);
  
  let aspect = Math.atan2(avgDzDy, avgDzDx) * (180 / Math.PI);
  aspect = (aspect + 360) % 360;

  return { slope, aspect };
};

export const calculateShadingFromTerrain = (
  terrainPoints: TerrainPoint[],
  panelPosition: { lat: number; lng: number; elevation: number },
  sunAltitude: number,
  sunAzimuth: number
): number => {
  const azimuthRad = (sunAzimuth - 180) * Math.PI / 180;
  const altitudeRad = sunAltitude * Math.PI / 180;

  const tanAltitude = Math.tan(altitudeRad);
  if (tanAltitude <= 0) return 1;

  const dx = Math.sin(azimuthRad);
  const dy = Math.cos(azimuthRad);

  let maxShadowRatio = 0;
  const searchRadius = 500;

  terrainPoints.forEach(point => {
    const pointDx = (point.lng - panelPosition.lng) * 111000 * Math.cos(panelPosition.lat * Math.PI / 180);
    const pointDy = (point.lat - panelPosition.lat) * 111000;
    
    const distance = Math.sqrt(pointDx * pointDx + pointDy * pointDy);
    if (distance === 0 || distance > searchRadius) return;

    const dotProduct = (pointDx * dx + pointDy * dy) / distance;
    if (dotProduct < 0.7) return;

    const elevationDiff = point.elevation - panelPosition.elevation;
    if (elevationDiff <= 0) return;

    const requiredHeight = distance * tanAltitude;
    const shadowRatio = elevationDiff / requiredHeight;

    if (shadowRatio > maxShadowRatio) {
      maxShadowRatio = shadowRatio;
    }
  });

  return Math.min(1, maxShadowRatio);
};
