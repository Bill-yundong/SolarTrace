import React, { useState, useEffect } from 'react';
import { dbService, generateMockWeatherData } from '../database/indexedDB';

interface DataSyncPanelProps {
  latitude: number;
  longitude: number;
  onDataLoaded?: () => void;
}

interface StorageStats {
  weatherDataCount: number;
  terrainDataCount: number;
  optimizationCount: number;
  lastWeatherSync: number;
}

export const DataSyncPanel: React.FC<DataSyncPanelProps> = ({
  latitude,
  longitude,
  onDataLoaded
}) => {
  const [stats, setStats] = useState<StorageStats | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState(0);
  const [syncMessage, setSyncMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const data = await dbService.getStorageStats();
      setStats(data);
    } catch (err) {
      console.error('Failed to load stats:', err);
    }
  };

  const handleSyncData = async () => {
    setIsSyncing(true);
    setSyncProgress(0);
    setSyncMessage('准备同步气象数据...');
    setError(null);

    try {
      const startDate = new Date();
      startDate.setFullYear(startDate.getFullYear() - 1);
      const endDate = new Date();

      setSyncProgress(10);
      setSyncMessage('生成气象模拟数据...');

      const mockData = generateMockWeatherData(latitude, longitude, startDate, endDate);

      setSyncProgress(50);
      setSyncMessage(`保存 ${mockData.length} 条数据到本地存储...`);

      await dbService.saveWeatherData(mockData);

      setSyncProgress(80);
      setSyncMessage('更新同步元数据...');

      await loadStats();

      setSyncProgress(100);
      setSyncMessage('同步完成！');

      onDataLoaded?.();

      setTimeout(() => {
        setIsSyncing(false);
        setSyncProgress(0);
        setSyncMessage('');
      }, 2000);

    } catch (err) {
      setError(err instanceof Error ? err.message : '同步失败');
      setIsSyncing(false);
      setSyncProgress(0);
    }
  };

  const handleClearData = async () => {
    if (window.confirm('确定要清除所有本地数据吗？此操作不可撤销。')) {
      try {
        await dbService.clearAll();
        await loadStats();
      } catch (err) {
        setError(err instanceof Error ? err.message : '清除数据失败');
      }
    }
  };

  const formatDate = (timestamp: number) => {
    if (timestamp === 0) return '从未同步';
    return new Date(timestamp).toLocaleString('zh-CN');
  };

  return (
    <div className="data-sync-panel">
      <style>{`
        .data-sync-panel {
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
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 16px;
          margin-bottom: 24px;
        }
        .stat-card {
          background: linear-gradient(135deg, #16213e 0%, #1a1a2e 100%);
          padding: 20px;
          border-radius: 12px;
          border: 1px solid #374151;
        }
        .stat-label {
          font-size: 14px;
          color: #9ca3af;
          margin-bottom: 8px;
        }
        .stat-value {
          font-size: 28px;
          font-weight: 700;
          color: #818cf8;
        }
        .sync-section {
          margin-bottom: 24px;
          padding: 20px;
          background: #16213e;
          border-radius: 12px;
          border: 1px solid #374151;
        }
        .sync-title {
          font-size: 16px;
          font-weight: 600;
          margin-bottom: 16px;
          color: #c4b5fd;
        }
        .sync-buttons {
          display: flex;
          gap: 12px;
          flex-wrap: wrap;
        }
        .sync-button {
          padding: 12px 24px;
          border: none;
          border-radius: 8px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s ease;
        }
        .sync-button.primary {
          background: linear-gradient(135deg, #4c1d95 0%, #6d28d9 100%);
          color: white;
        }
        .sync-button.primary:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 4px 20px rgba(109, 40, 217, 0.4);
        }
        .sync-button.danger {
          background: transparent;
          color: #f87171;
          border: 1px solid #f87171;
        }
        .sync-button.danger:hover:not(:disabled) {
          background: rgba(248, 113, 113, 0.1);
        }
        .sync-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .progress-section {
          margin-top: 16px;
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
        .error-message {
          padding: 16px;
          background: rgba(239, 68, 68, 0.1);
          border: 1px solid #ef4444;
          border-radius: 8px;
          color: #fca5a5;
          margin-top: 16px;
        }
        .location-info {
          margin-top: 24px;
          padding: 16px;
          background: #16213e;
          border-radius: 8px;
          border: 1px solid #374151;
        }
        .location-title {
          font-size: 14px;
          font-weight: 600;
          color: #c4b5fd;
          margin-bottom: 12px;
        }
        .location-item {
          display: flex;
          justify-content: space-between;
          padding: 8px 0;
          border-bottom: 1px solid #374151;
          font-size: 14px;
        }
        .location-item:last-child {
          border-bottom: none;
        }
        .location-value {
          color: #818cf8;
          font-weight: 500;
        }
        .last-sync {
          margin-top: 16px;
          padding: 12px;
          background: rgba(129, 140, 248, 0.1);
          border-radius: 8px;
          font-size: 14px;
          color: #c4b5fd;
        }
      `}</style>

      <div className="panel-header">
        <h2 className="panel-title">数据同步管理</h2>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">气象数据记录</div>
          <div className="stat-value">{stats?.weatherDataCount || 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">地形数据点</div>
          <div className="stat-value">{stats?.terrainDataCount || 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">优化历史记录</div>
          <div className="stat-value">{stats?.optimizationCount || 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">上次同步</div>
          <div className="stat-value" style={{ fontSize: 14 }}>
            {formatDate(stats?.lastWeatherSync || 0)}
          </div>
        </div>
      </div>

      <div className="sync-section">
        <h3 className="sync-title">数据同步操作</h3>
        <div className="sync-buttons">
          <button 
            className="sync-button primary"
            onClick={handleSyncData}
            disabled={isSyncing}
          >
            {isSyncing ? '同步中...' : '同步气象数据（模拟）'}
          </button>
          <button 
            className="sync-button danger"
            onClick={handleClearData}
            disabled={isSyncing}
          >
            清除所有数据
          </button>
        </div>

        {(isSyncing || syncProgress > 0) && (
          <div className="progress-section">
            <div className="progress-label">
              <span>同步进度</span>
              <span>{Math.round(syncProgress)}%</span>
            </div>
            <div className="progress-bar-container">
              <div 
                className="progress-fill" 
                style={{ width: `${syncProgress}%` }}
              />
            </div>
            {syncMessage && (
              <div className="progress-message">{syncMessage}</div>
            )}
          </div>
        )}

        {error && (
          <div className="error-message">
            <strong>错误:</strong> {error}
          </div>
        )}
      </div>

      <div className="location-info">
        <h3 className="location-title">同步目标区域</h3>
        <div className="location-item">
          <span>纬度 (Latitude)</span>
          <span className="location-value">{latitude.toFixed(6)}°</span>
        </div>
        <div className="location-item">
          <span>经度 (Longitude)</span>
          <span className="location-value">{longitude.toFixed(6)}°</span>
        </div>
        <div className="last-sync">
          <strong>提示:</strong> 点击"同步气象数据"将生成过去一年的模拟气象数据（包括太阳辐射、温度、云量等），并保存到本地 IndexedDB 数据库中。
        </div>
      </div>
    </div>
  );
};
