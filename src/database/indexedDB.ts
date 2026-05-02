import { openDB } from 'idb';
import type { IDBPDatabase, DBSchema } from 'idb';
import type { WeatherData, TerrainPoint, OptimizationResult, SolarPanel } from '../types';

interface SolarTraceDB extends DBSchema {
  weatherData: {
    key: string;
    value: WeatherData;
    indexes: {
      'by-date': string;
      'by-location': [number, number];
      'by-timestamp': number;
    };
  };
  terrainData: {
    key: string;
    value: TerrainPoint & { cachedAt: number; gridId?: string; id?: string };
    indexes: {
      'by-coordinate': [number, number];
      'by-grid': string;
    };
  };
  optimizationHistory: {
    key: string;
    value: OptimizationResult & {
      location: { lat: number; lng: number };
      timestamp: number;
      configuration: SolarPanel[];
    };
    indexes: {
      'by-location': [number, number];
      'by-timestamp': number;
    };
  };
  syncMetadata: {
    key: string;
    value: {
      storeName: string;
      lastSync: number;
      lastCursor: string;
      pendingDeletions: string[];
    };
  };
}

const DB_NAME = 'SolarTraceDB';
const DB_VERSION = 1;

class DatabaseService {
  private db: IDBPDatabase<SolarTraceDB> | null = null;
  private initPromise: Promise<IDBPDatabase<SolarTraceDB>> | null = null;

  async init(): Promise<IDBPDatabase<SolarTraceDB>> {
    if (this.db) return this.db;
    if (this.initPromise) return this.initPromise;

    this.initPromise = openDB<SolarTraceDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('weatherData')) {
          const weatherStore = db.createObjectStore('weatherData', { keyPath: 'id' });
          weatherStore.createIndex('by-date', 'date', { unique: false });
          weatherStore.createIndex('by-location', ['lat', 'lng'], { unique: false });
          weatherStore.createIndex('by-timestamp', 'timestamp', { unique: false });
        }

        if (!db.objectStoreNames.contains('terrainData')) {
          const terrainStore = db.createObjectStore('terrainData', { keyPath: 'id' });
          terrainStore.createIndex('by-coordinate', ['lat', 'lng'], { unique: false });
          terrainStore.createIndex('by-grid', 'gridId', { unique: false });
        }

        if (!db.objectStoreNames.contains('optimizationHistory')) {
          const optStore = db.createObjectStore('optimizationHistory', { keyPath: 'id' });
          optStore.createIndex('by-location', ['location.lat', 'location.lng'], { unique: false });
          optStore.createIndex('by-timestamp', 'timestamp', { unique: false });
        }

        if (!db.objectStoreNames.contains('syncMetadata')) {
          db.createObjectStore('syncMetadata', { keyPath: 'storeName' });
        }
      },
    });

    this.db = await this.initPromise;
    return this.db;
  }

  private async getDB(): Promise<IDBPDatabase<SolarTraceDB>> {
    return this.init();
  }

  async saveWeatherData(data: WeatherData | WeatherData[]): Promise<void> {
    const db = await this.getDB();
    const tx = db.transaction('weatherData', 'readwrite');
    const store = tx.store;

    const dataArray = Array.isArray(data) ? data : [data];
    
    for (const item of dataArray) {
      await store.put(item);
    }

    await tx.done;
    await this.updateSyncMetadata('weatherData');
  }

  async getWeatherData(
    options: {
      lat?: number;
      lng?: number;
      startDate?: string;
      endDate?: string;
      limit?: number;
    } = {}
  ): Promise<WeatherData[]> {
    const db = await this.getDB();
    const tx = db.transaction('weatherData', 'readonly');
    const store = tx.store;

    let results: WeatherData[] = [];
    const limit = options.limit;

    if (options.lat !== undefined && options.lng !== undefined) {
      const index = store.index('by-location');
      const range = IDBKeyRange.bound(
        [options.lat - 0.01, options.lng - 0.01],
        [options.lat + 0.01, options.lng + 0.01]
      );
      results = limit ? await index.getAll(range, limit) : await index.getAll(range);
    } else if (options.startDate || options.endDate) {
      const index = store.index('by-date');
      let range: IDBKeyRange | undefined;
      
      if (options.startDate && options.endDate) {
        range = IDBKeyRange.bound(options.startDate, options.endDate);
      } else if (options.startDate) {
        range = IDBKeyRange.lowerBound(options.startDate);
      } else if (options.endDate) {
        range = IDBKeyRange.upperBound(options.endDate);
      }
      
      if (range) {
        results = limit ? await index.getAll(range, limit) : await index.getAll(range);
      } else {
        results = limit ? await store.getAll(undefined, limit) : await store.getAll();
      }
    } else {
      results = limit ? await store.getAll(undefined, limit) : await store.getAll();
    }

    await tx.done;
    return results;
  }

  async getLatestWeatherTimestamp(): Promise<number> {
    const db = await this.getDB();
    const tx = db.transaction('weatherData', 'readonly');
    const index = tx.store.index('by-timestamp');
    
    let maxTimestamp = 0;
    
    let cursor = await index.openCursor(null, 'prev');
    if (cursor) {
      maxTimestamp = cursor.value.timestamp;
    }

    await tx.done;
    return maxTimestamp;
  }

  async saveTerrainData(
    data: (TerrainPoint & { cachedAt: number; gridId?: string })[],
    gridId?: string
  ): Promise<void> {
    const db = await this.getDB();
    const tx = db.transaction('terrainData', 'readwrite');
    const store = tx.store;

    for (const item of data) {
      const id = `${item.lat.toFixed(6)}_${item.lng.toFixed(6)}`;
      await store.put({
        ...item,
        id,
        cachedAt: item.cachedAt || Date.now(),
        gridId: gridId || item.gridId
      });
    }

    await tx.done;
  }

  async getTerrainData(
    bounds?: { north: number; south: number; east: number; west: number }
  ): Promise<(TerrainPoint & { cachedAt: number; gridId?: string })[]> {
    const db = await this.getDB();
    const tx = db.transaction('terrainData', 'readonly');
    const store = tx.store;

    if (!bounds) {
      const allData = await store.getAll();
      await tx.done;
      return allData;
    }

    const index = store.index('by-coordinate');
    const range = IDBKeyRange.bound(
      [bounds.south, bounds.west],
      [bounds.north, bounds.east]
    );
    
    const results = await index.getAll(range);
    await tx.done;
    return results;
  }

  async getTerrainDataByGrid(gridId: string): Promise<(TerrainPoint & { cachedAt: number; gridId?: string })[]> {
    const db = await this.getDB();
    const tx = db.transaction('terrainData', 'readonly');
    const index = tx.store.index('by-grid');
    
    const results = await index.getAll(IDBKeyRange.only(gridId));
    await tx.done;
    return results;
  }

  async saveOptimizationResult(
    result: OptimizationResult,
    location: { lat: number; lng: number },
    configuration: SolarPanel[]
  ): Promise<string> {
    const db = await this.getDB();
    const id = `${location.lat.toFixed(4)}_${location.lng.toFixed(4)}_${Date.now()}`;
    
    const record = {
      id,
      ...result,
      location,
      timestamp: Date.now(),
      configuration
    };

    await db.put('optimizationHistory', record);
    return id;
  }

  async getOptimizationHistory(
    location?: { lat: number; lng: number },
    limit?: number
  ): Promise<(OptimizationResult & {
    location: { lat: number; lng: number };
    timestamp: number;
    configuration: SolarPanel[];
  })[]> {
    const db = await this.getDB();
    const tx = db.transaction('optimizationHistory', 'readonly');
    const store = tx.store;

    let results: (OptimizationResult & {
      location: { lat: number; lng: number };
      timestamp: number;
      configuration: SolarPanel[];
    })[];

    if (location) {
      const index = store.index('by-location');
      const range = IDBKeyRange.bound(
        [location.lat - 0.1, location.lng - 0.1],
        [location.lat + 0.1, location.lng + 0.1]
      );
      results = await index.getAll(range, limit);
    } else {
      const index = store.index('by-timestamp');
      results = await index.getAll(null, limit);
    }

    await tx.done;
    return results.sort((a, b) => b.timestamp - a.timestamp);
  }

  async getSyncMetadata(storeName: string): Promise<{
    storeName: string;
    lastSync: number;
    lastCursor: string;
    pendingDeletions: string[];
  } | undefined> {
    const db = await this.getDB();
    return db.get('syncMetadata', storeName);
  }

  private async updateSyncMetadata(storeName: string): Promise<void> {
    const db = await this.getDB();
    const existing = await db.get('syncMetadata', storeName);
    
    await db.put('syncMetadata', {
      storeName,
      lastSync: Date.now(),
      lastCursor: existing?.lastCursor || '',
      pendingDeletions: existing?.pendingDeletions || []
    });
  }

  async syncWeatherDataIncremental(
    fetchData: (since: number) => Promise<{ data: WeatherData[]; hasMore: boolean; cursor: string }>,
    onProgress?: (progress: number, message: string) => void
  ): Promise<{ totalSynced: number; hasMore: boolean }> {
    const metadata = await this.getSyncMetadata('weatherData');
    const lastSync = metadata?.lastSync || 0;
    const lastCursor = metadata?.lastCursor || '';

    let totalSynced = 0;
    let hasMore = true;
    let currentCursor = lastCursor;

    onProgress?.(0, '开始同步气象数据...');

    while (hasMore) {
      onProgress?.(
        Math.min(90, (totalSynced / 1000) * 100),
        `正在同步数据: 已同步 ${totalSynced} 条记录`
      );

      const result = await fetchData(lastSync);
      
      if (result.data.length > 0) {
        await this.saveWeatherData(result.data);
        totalSynced += result.data.length;
      }

      hasMore = result.hasMore;
      currentCursor = result.cursor;

      if (hasMore) {
        const db = await this.getDB();
        await db.put('syncMetadata', {
          storeName: 'weatherData',
          lastSync: Date.now(),
          lastCursor: currentCursor,
          pendingDeletions: metadata?.pendingDeletions || []
        });
      }
    }

    onProgress?.(100, '气象数据同步完成！');

    await this.updateSyncMetadata('weatherData');

    return { totalSynced, hasMore };
  }

  async clearOldData(daysToKeep: number = 365): Promise<number> {
    const db = await this.getDB();
    const cutoffTimestamp = Date.now() - daysToKeep * 24 * 60 * 60 * 1000;
    
    let deletedCount = 0;

    const tx = db.transaction('weatherData', 'readwrite');
    const index = tx.store.index('by-timestamp');
    
    let cursor = await index.openCursor(IDBKeyRange.upperBound(cutoffTimestamp));
    
    while (cursor) {
      await cursor.delete();
      deletedCount++;
      cursor = await cursor.continue();
    }

    await tx.done;
    return deletedCount;
  }

  async getStorageStats(): Promise<{
    weatherDataCount: number;
    terrainDataCount: number;
    optimizationCount: number;
    lastWeatherSync: number;
  }> {
    const db = await this.getDB();
    
    const weatherTx = db.transaction('weatherData', 'readonly');
    const weatherCount = await weatherTx.store.count();
    
    const terrainTx = db.transaction('terrainData', 'readonly');
    const terrainCount = await terrainTx.store.count();
    
    const optTx = db.transaction('optimizationHistory', 'readonly');
    const optCount = await optTx.store.count();
    
    const metadata = await this.getSyncMetadata('weatherData');

    return {
      weatherDataCount: weatherCount,
      terrainDataCount: terrainCount,
      optimizationCount: optCount,
      lastWeatherSync: metadata?.lastSync || 0
    };
  }

  async close(): Promise<void> {
    if (this.db) {
      this.db.close();
      this.db = null;
      this.initPromise = null;
    }
  }

  async clearAll(): Promise<void> {
    const db = await this.getDB();
    
    const tx = db.transaction(
      ['weatherData', 'terrainData', 'optimizationHistory', 'syncMetadata'],
      'readwrite'
    );
    
    await tx.objectStore('weatherData').clear();
    await tx.objectStore('terrainData').clear();
    await tx.objectStore('optimizationHistory').clear();
    await tx.objectStore('syncMetadata').clear();
    
    await tx.done;
  }
}

export const dbService = new DatabaseService();

export const generateMockWeatherData = (
  lat: number,
  lng: number,
  startDate: Date,
  endDate: Date
): WeatherData[] => {
  const data: WeatherData[] = [];
  const currentDate = new Date(startDate);

  while (currentDate <= endDate) {
    const dayOfYear = Math.floor(
      (currentDate.getTime() - new Date(currentDate.getFullYear(), 0, 0).getTime()) / 
      (1000 * 60 * 60 * 24)
    );

    const seasonalFactor = Math.sin((dayOfYear - 80) * Math.PI / 182.5) * 0.5 + 0.5;
    const baseRadiation = 3 + seasonalFactor * 5;
    const cloudCover = Math.random() * 30 + seasonalFactor * 20;
    const effectiveRadiation = baseRadiation * (1 - cloudCover / 100);

    data.push({
      id: `${lat.toFixed(4)}_${lng.toFixed(4)}_${currentDate.toISOString().split('T')[0]}`,
      date: currentDate.toISOString().split('T')[0],
      lat,
      lng,
      solarRadiation: Math.max(0, effectiveRadiation),
      temperature: 15 + seasonalFactor * 15 + (Math.random() - 0.5) * 5,
      cloudCover,
      windSpeed: 5 + Math.random() * 10,
      timestamp: currentDate.getTime()
    });

    currentDate.setDate(currentDate.getDate() + 1);
  }

  return data;
};
