import React, { useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts';
import type { ShadowInfo, SolarPanel, SolarPosition } from '../types';

interface ShadowDashboardProps {
  panels: SolarPanel[];
  shadowInfos: ShadowInfo[];
  solarPosition: SolarPosition | null;
  currentTime: Date;
  totalShadowPercentage: number;
}

export const ShadowDashboard: React.FC<ShadowDashboardProps> = ({
  panels,
  shadowInfos,
  solarPosition,
  currentTime,
  totalShadowPercentage
}) => {
  const shadowChartData = useMemo(() => {
    return shadowInfos.map(info => ({
      name: `Panel ${info.panelId.slice(-4)}`,
      shadow: info.shadowPercentage,
      intensity: info.shadowIntensity
    }));
  }, [shadowInfos]);

  const hourlyShadowData = useMemo(() => {
    const hours = [];
    for (let h = 6; h <= 18; h++) {
      hours.push({
        time: `${h}:00`,
        expectedShadow: Math.sin((h - 6) * Math.PI / 12) * 30 + Math.random() * 10
      });
    }
    return hours;
  }, []);

  const getShadowColor = (percentage: number) => {
    if (percentage < 20) return '#10b981';
    if (percentage < 50) return '#f59e0b';
    return '#ef4444';
  };

  const getShadowStatus = (percentage: number) => {
    if (percentage < 20) return '正常';
    if (percentage < 50) return '轻微遮挡';
    return '严重遮挡';
  };

  return (
    <div className="shadow-dashboard">
      <style>{`
        .shadow-dashboard {
          padding: 20px;
          background: #1a1a2e;
          border-radius: 12px;
          color: #e4e4e7;
        }
        .dashboard-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 24px;
          padding-bottom: 16px;
          border-bottom: 1px solid #374151;
        }
        .dashboard-title {
          font-size: 24px;
          font-weight: 700;
          color: #818cf8;
        }
        .time-display {
          font-size: 16px;
          color: #9ca3af;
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
        }
        .stat-value.high { color: #ef4444; }
        .stat-value.medium { color: #f59e0b; }
        .stat-value.low { color: #10b981; }
        .stat-value.info { color: #818cf8; }
        .charts-container {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 24px;
          margin-bottom: 24px;
        }
        .chart-card {
          background: #16213e;
          padding: 20px;
          border-radius: 12px;
          border: 1px solid #374151;
        }
        .chart-title {
          font-size: 16px;
          font-weight: 600;
          margin-bottom: 16px;
          color: #c4b5fd;
        }
        .panel-list {
          background: #16213e;
          border-radius: 12px;
          border: 1px solid #374151;
          overflow: hidden;
        }
        .panel-header {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr 1fr 1fr;
          padding: 12px 16px;
          background: #1e293b;
          font-weight: 600;
          color: #9ca3af;
          font-size: 14px;
        }
        .panel-row {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr 1fr 1fr;
          padding: 16px;
          border-bottom: 1px solid #374151;
          align-items: center;
        }
        .panel-row:last-child {
          border-bottom: none;
        }
        .panel-row:hover {
          background: #1e293b;
        }
        .progress-bar {
          width: 100%;
          height: 8px;
          background: #374151;
          border-radius: 4px;
          overflow: hidden;
        }
        .progress-fill {
          height: 100%;
          border-radius: 4px;
          transition: width 0.3s ease;
        }
        .solar-info {
          display: flex;
          gap: 24px;
          padding: 16px;
          background: linear-gradient(135deg, #4c1d95 0%, #5b21b6 100%);
          border-radius: 12px;
          margin-top: 24px;
        }
        .solar-item {
          text-align: center;
        }
        .solar-label {
          font-size: 12px;
          color: #c4b5fd;
          margin-bottom: 4px;
        }
        .solar-value {
          font-size: 20px;
          font-weight: 700;
          color: #fff;
        }
        @media (max-width: 1024px) {
          .charts-container {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <div className="dashboard-header">
        <h2 className="dashboard-title">光伏板遮挡动态看板</h2>
        <div className="time-display">
          当前时间: {currentTime.toLocaleString('zh-CN')}
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">光伏板总数</div>
          <div className="stat-value info">{panels.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">平均遮挡率</div>
          <div className={`stat-value ${
            totalShadowPercentage < 20 ? 'low' : totalShadowPercentage < 50 ? 'medium' : 'high'
          }`}>
            {totalShadowPercentage.toFixed(1)}%
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">受遮挡板数量</div>
          <div className={`stat-value ${
            shadowInfos.filter(s => s.shadowPercentage > 20).length === 0 ? 'low' : 'medium'
          }`}>
            {shadowInfos.filter(s => s.shadowPercentage > 20).length}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">严重遮挡</div>
          <div className={`stat-value ${
            shadowInfos.filter(s => s.shadowPercentage > 50).length === 0 ? 'low' : 'high'
          }`}>
            {shadowInfos.filter(s => s.shadowPercentage > 50).length}
          </div>
        </div>
      </div>

      <div className="charts-container">
        <div className="chart-card">
          <h3 className="chart-title">各光伏板遮挡率分布</h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={shadowChartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="name" stroke="#9ca3af" fontSize={12} />
              <YAxis stroke="#9ca3af" fontSize={12} />
              <Tooltip 
                contentStyle={{ 
                  background: '#1e293b', 
                  border: '1px solid #374151',
                  borderRadius: '8px',
                  color: '#e4e4e7'
                }}
              />
              <Bar dataKey="shadow" name="遮挡率 (%)" radius={[4, 4, 0, 0]}>
                {shadowChartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={getShadowColor(entry.shadow)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-card">
          <h3 className="chart-title">全天遮挡趋势预测</h3>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={hourlyShadowData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="time" stroke="#9ca3af" fontSize={12} />
              <YAxis stroke="#9ca3af" fontSize={12} />
              <Tooltip 
                contentStyle={{ 
                  background: '#1e293b', 
                  border: '1px solid #374151',
                  borderRadius: '8px',
                  color: '#e4e4e7'
                }}
              />
              <Legend />
              <Line 
                type="monotone" 
                dataKey="expectedShadow" 
                name="预测遮挡率 (%)"
                stroke="#818cf8" 
                strokeWidth={2}
                dot={{ fill: '#818cf8', r: 4 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="panel-list">
        <div className="panel-header">
          <span>光伏板ID</span>
          <span>状态</span>
          <span>遮挡率</span>
          <span>遮挡强度</span>
          <span>遮挡时段</span>
        </div>
        {shadowInfos.map((info) => (
            <div key={info.panelId} className="panel-row">
              <span style={{ fontWeight: 500 }}>
                {info.panelId}
              </span>
              <span style={{ color: getShadowColor(info.shadowPercentage) }}>
                {getShadowStatus(info.shadowPercentage)}
              </span>
              <span>
                <div className="progress-bar">
                  <div 
                    className="progress-fill" 
                    style={{ 
                      width: `${info.shadowPercentage}%`,
                      backgroundColor: getShadowColor(info.shadowPercentage)
                    }}
                  />
                </div>
                <span style={{ fontSize: 12, color: '#9ca3af' }}>
                  {info.shadowPercentage.toFixed(1)}%
                </span>
              </span>
              <span>{info.shadowIntensity.toFixed(1)}</span>
              <span style={{ fontSize: 13, color: '#9ca3af' }}>
                {info.shadowStartTime} - {info.shadowEndTime}
              </span>
            </div>
        ))}
      </div>

      {solarPosition && (
        <div className="solar-info">
          <div className="solar-item">
            <div className="solar-label">太阳高度角</div>
            <div className="solar-value">{solarPosition.altitude.toFixed(2)}°</div>
          </div>
          <div className="solar-item">
            <div className="solar-label">太阳方位角</div>
            <div className="solar-value">{solarPosition.azimuth.toFixed(2)}°</div>
          </div>
          <div className="solar-item">
            <div className="solar-label">遮挡风险</div>
            <div className="solar-value" style={{ 
              color: solarPosition.altitude > 45 ? '#10b981' : 
                     solarPosition.altitude > 20 ? '#f59e0b' : '#ef4444'
            }}>
              {solarPosition.altitude > 45 ? '低' : 
               solarPosition.altitude > 20 ? '中' : '高'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
