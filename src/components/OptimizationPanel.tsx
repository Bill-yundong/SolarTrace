import React from 'react';
import type { OptimizationResult, SolarPanel, WeatherData, TerrainPoint } from '../types';

interface OptimizationPanelProps {
  isRunning: boolean;
  progress: number;
  message: string;
  result: OptimizationResult | null;
  error: string | null;
  onRunOptimization: (params: {
    latitude: number;
    longitude: number;
    elevation: number;
    panels: SolarPanel[];
    weatherData: WeatherData[];
    terrainPoints: TerrainPoint[];
  }) => void;
  latitude: number;
  longitude: number;
  panels: SolarPanel[];
  weatherData: WeatherData[];
  terrainPoints: TerrainPoint[];
}

export const OptimizationPanel: React.FC<OptimizationPanelProps> = ({
  isRunning,
  progress,
  message,
  result,
  error,
  onRunOptimization,
  latitude,
  longitude,
  panels,
  weatherData,
  terrainPoints
}) => {
  const handleRunOptimization = () => {
    onRunOptimization({
      latitude,
      longitude,
      elevation: 50,
      panels,
      weatherData,
      terrainPoints
    });
  };

  return (
    <div className="optimization-panel">
      <style>{`
        .optimization-panel {
          padding: 20px;
          background: #1a1a2e;
          border-radius: 12px;
          color: #e4e4e7;
        }
        .panel-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 24px;
        }
        .panel-title {
          font-size: 24px;
          font-weight: 700;
          color: #818cf8;
        }
        .run-button {
          padding: 12px 32px;
          background: linear-gradient(135deg, #4c1d95 0%, #6d28d9 100%);
          color: white;
          border: none;
          border-radius: 8px;
          font-size: 16px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s ease;
        }
        .run-button:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 4px 20px rgba(109, 40, 217, 0.4);
        }
        .run-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .progress-section {
          margin-bottom: 24px;
        }
        .progress-label {
          display: flex;
          justify-content: space-between;
          margin-bottom: 8px;
          font-size: 14px;
          color: #9ca3af;
        }
        .progress-bar-container {
          width: 100%;
          height: 12px;
          background: #374151;
          border-radius: 6px;
          overflow: hidden;
        }
        .progress-fill {
          height: 100%;
          background: linear-gradient(90deg, #4c1d95 0%, #8b5cf6 100%);
          border-radius: 6px;
          transition: width 0.3s ease;
        }
        .progress-message {
          margin-top: 8px;
          font-size: 14px;
          color: #c4b5fd;
          font-style: italic;
        }
        .result-section {
          margin-top: 24px;
        }
        .result-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 16px;
        }
        .result-card {
          background: linear-gradient(135deg, #16213e 0%, #1a1a2e 100%);
          padding: 20px;
          border-radius: 12px;
          border: 1px solid #374151;
        }
        .result-label {
          font-size: 14px;
          color: #9ca3af;
          margin-bottom: 8px;
        }
        .result-value {
          font-size: 28px;
          font-weight: 700;
        }
        .result-value.primary { color: #818cf8; }
        .result-value.positive { color: #10b981; }
        .result-value.neutral { color: #f59e0b; }
        .result-value.info { color: #60a5fa; }
        .error-message {
          padding: 16px;
          background: rgba(239, 68, 68, 0.1);
          border: 1px solid #ef4444;
          border-radius: 8px;
          color: #fca5a5;
          margin-bottom: 16px;
        }
        .info-section {
          margin-top: 24px;
          padding: 16px;
          background: #16213e;
          border-radius: 8px;
          border: 1px solid #374151;
        }
        .info-title {
          font-size: 14px;
          font-weight: 600;
          color: #c4b5fd;
          margin-bottom: 12px;
        }
        .info-item {
          display: flex;
          justify-content: space-between;
          padding: 8px 0;
          border-bottom: 1px solid #374151;
          font-size: 14px;
        }
        .info-item:last-child {
          border-bottom: none;
        }
        .info-value {
          color: #818cf8;
          font-weight: 500;
        }
      `}</style>

      <div className="panel-header">
        <h2 className="panel-title">最优倾角优化分析</h2>
        <button 
          className="run-button"
          onClick={handleRunOptimization}
          disabled={isRunning}
        >
          {isRunning ? '优化中...' : '开始优化'}
        </button>
      </div>

      <div className="info-section">
        <h3 className="info-title">当前配置</h3>
        <div className="info-item">
          <span>地理位置</span>
          <span className="info-value">{latitude.toFixed(4)}°N, {longitude.toFixed(4)}°E</span>
        </div>
        <div className="info-item">
          <span>光伏板数量</span>
          <span className="info-value">{panels.length} 块</span>
        </div>
        <div className="info-item">
          <span>气象数据量</span>
          <span className="info-value">{weatherData.length} 条记录</span>
        </div>
        <div className="info-item">
          <span>地形数据点</span>
          <span className="info-value">{terrainPoints.length} 个</span>
        </div>
      </div>

      {error && (
        <div className="error-message">
          <strong>错误:</strong> {error}
        </div>
      )}

      {(isRunning || progress > 0) && (
        <div className="progress-section">
          <div className="progress-label">
            <span>优化进度</span>
            <span>{Math.round(progress)}%</span>
          </div>
          <div className="progress-bar-container">
            <div 
              className="progress-fill" 
              style={{ width: `${progress}%` }}
            />
          </div>
          {message && (
            <div className="progress-message">{message}</div>
          )}
        </div>
      )}

      {result && (
        <div className="result-section">
          <h3 className="info-title" style={{ marginBottom: 16 }}>优化结果</h3>
          <div className="result-grid">
            <div className="result-card">
              <div className="result-label">最优倾角</div>
              <div className="result-value primary">{result.optimalTilt}°</div>
            </div>
            <div className="result-card">
              <div className="result-label">最优方位角</div>
              <div className="result-value neutral">{result.optimalAzimuth}°</div>
            </div>
            <div className="result-card">
              <div className="result-label">预期发电增益</div>
              <div className="result-value positive">+{result.expectedGain.toFixed(2)}%</div>
            </div>
            <div className="result-card">
              <div className="result-label">结果置信度</div>
              <div className="result-value info">{result.confidence.toFixed(1)}%</div>
            </div>
          </div>
          
          <div className="info-section" style={{ marginTop: 24 }}>
            <div className="info-item">
              <span>分析耗时</span>
              <span className="info-value">{result.analysisTime.toFixed(2)} 秒</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
