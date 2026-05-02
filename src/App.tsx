import { useState, useEffect, useCallback } from 'react';
import type { SolarPanel, WeatherData } from './types';
import { useSolarSimulation, useOptimization } from './hooks/useSolarSimulation';
import { ShadowDashboard } from './components/ShadowDashboard';
import { OptimizationPanel } from './components/OptimizationPanel';
import { DataSyncPanel } from './components/DataSyncPanel';
import { dbService } from './database/indexedDB';
import './App.css';

const DEFAULT_LATITUDE = 30.5728;
const DEFAULT_LONGITUDE = 104.0668;

function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'optimization' | 'sync'>('dashboard');
  const [panels, setPanels] = useState<SolarPanel[]>([]);
  const [weatherData, setWeatherData] = useState<WeatherData[]>([]);

  useEffect(() => {
    const defaultPanels: SolarPanel[] = [];
    const rows = 3;
    const cols = 4;
    const spacing = 8;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        defaultPanels.push({
          id: `panel_${row}_${col}`,
          position: {
            x: col * spacing,
            y: 0,
            z: row * spacing
          },
          width: 2,
          height: 1,
          tilt: 30,
          azimuth: 180,
          efficiency: 0.22
        });
      }
    }

    setPanels(defaultPanels);
  }, []);

  useEffect(() => {
    loadWeatherData();
  }, []);

  const loadWeatherData = async () => {
    try {
      const data = await dbService.getWeatherData({
        limit: 365
      });
      setWeatherData(data);
    } catch (error) {
      console.error('Failed to load weather data:', error);
    }
  };

  const simulation = useSolarSimulation(
    panels,
    DEFAULT_LATITUDE,
    DEFAULT_LONGITUDE
  );

  const optimization = useOptimization();

  const handleDataLoaded = useCallback(() => {
    loadWeatherData();
  }, []);

  const handleTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = e.target.value;
    const [hours, minutes] = time.split(':').map(Number);
    const newDate = new Date(simulation.currentTime);
    newDate.setHours(hours, minutes, 0, 0);
    simulation.setTime(newDate);
  };

  const formatTimeForInput = (date: Date) => {
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  };

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="header-left">
          <h1 className="app-title">SolarTrace</h1>
          <p className="app-subtitle">光伏阵列发电增益优化平台</p>
        </div>
        <div className="header-right">
          <div className="location-display">
            <span className="location-label">位置:</span>
            <span className="location-value">
              {DEFAULT_LATITUDE.toFixed(4)}°N, {DEFAULT_LONGITUDE.toFixed(4)}°E
            </span>
          </div>
        </div>
      </header>

      <nav className="app-nav">
        <button 
          className={`nav-tab ${activeTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => setActiveTab('dashboard')}
        >
          <span className="tab-icon">📊</span>
          遮挡动态看板
        </button>
        <button 
          className={`nav-tab ${activeTab === 'optimization' ? 'active' : ''}`}
          onClick={() => setActiveTab('optimization')}
        >
          <span className="tab-icon">⚡</span>
          倾角优化分析
        </button>
        <button 
          className={`nav-tab ${activeTab === 'sync' ? 'active' : ''}`}
          onClick={() => setActiveTab('sync')}
        >
          <span className="tab-icon">🔄</span>
          数据同步管理
        </button>
      </nav>

      <main className="app-main">
        {activeTab === 'dashboard' && (
          <div className="dashboard-content">
            <div className="simulation-controls">
              <div className="control-group">
                <label className="control-label">时间控制</label>
                <input 
                  type="time" 
                  className="time-input"
                  value={formatTimeForInput(simulation.currentTime)}
                  onChange={handleTimeChange}
                />
              </div>
              <div className="control-group">
                <label className="control-label">播放速度</label>
                <select 
                  className="speed-select"
                  value={simulation.playSpeed}
                  onChange={(e) => simulation.setPlaySpeed(Number(e.target.value))}
                >
                  <option value={1}>1x</option>
                  <option value={5}>5x</option>
                  <option value={10}>10x</option>
                  <option value={30}>30x</option>
                  <option value={60}>60x</option>
                </select>
              </div>
              <div className="control-group">
                <button 
                  className={`play-button ${simulation.isRunning ? 'playing' : ''}`}
                  onClick={simulation.togglePlay}
                >
                  {simulation.isRunning ? '⏸ 暂停' : '▶ 播放'}
                </button>
                <button 
                  className="reset-button"
                  onClick={simulation.resetToNoon}
                >
                  ↺ 重置
                </button>
              </div>
            </div>

            {simulation.sunrise && simulation.sunset && (
              <div className="solar-info-bar">
                <span>
                  <strong>日出:</strong> {simulation.sunrise.toLocaleTimeString('zh-CN')}
                </span>
                <span>
                  <strong>日落:</strong> {simulation.sunset.toLocaleTimeString('zh-CN')}
                </span>
                <span>
                  <strong>当前时间:</strong> {simulation.currentTime.toLocaleTimeString('zh-CN')}
                </span>
              </div>
            )}

            <ShadowDashboard 
              panels={panels}
              shadowInfos={simulation.shadowInfos}
              solarPosition={simulation.solarPosition}
              currentTime={simulation.currentTime}
              totalShadowPercentage={simulation.getTotalShadowPercentage()}
            />
          </div>
        )}

        {activeTab === 'optimization' && (
          <OptimizationPanel
            isRunning={optimization.isRunning}
            progress={optimization.progress}
            message={optimization.message}
            result={optimization.result}
            error={optimization.error}
            onRunOptimization={optimization.runOptimization}
            latitude={DEFAULT_LATITUDE}
            longitude={DEFAULT_LONGITUDE}
            panels={panels}
            weatherData={weatherData}
            terrainPoints={simulation.terrainData}
          />
        )}

        {activeTab === 'sync' && (
          <DataSyncPanel
            latitude={DEFAULT_LATITUDE}
            longitude={DEFAULT_LONGITUDE}
            onDataLoaded={handleDataLoaded}
          />
        )}
      </main>

      <footer className="app-footer">
        <p>
          SolarTrace - 基于 React 的光伏阵列发电增益优化平台 | 
          空间几何计算 · 地形阴影模拟 · 最优倾角分析 · IndexedDB 数据同步
        </p>
      </footer>
    </div>
  );
}

export default App;
