import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import type { RiskLevel } from '../../types';

interface RiskChartProps {
  data: Array<{
    level: RiskLevel;
    count: number;
  }>;
  title?: string;
}

export const RiskChart: React.FC<RiskChartProps> = ({
  data,
  title = 'Risk Distribution',
}) => {
  const COLORS: Record<RiskLevel, string> = {
    CRITICAL: '#ff1744',
    HIGH: '#ff6d00',
    MEDIUM: '#ffd600',
    LOW: '#00e676',
  };

  const chartData = data.map((item) => ({
    name: item.level,
    value: item.count,
    fill: COLORS[item.level],
  }));

  return (
    <div className="chart-container">
      <h3>{title}</h3>
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            labelLine={false}
            label={({ name, value }) => `${name}: ${value}`}
            outerRadius={80}
            fill="#8884d8"
            dataKey="value"
          >
            {chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.fill} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              background: 'rgba(20, 20, 40, 0.9)',
              border: '1px solid rgba(100, 200, 255, 0.3)',
              borderRadius: '6px',
            }}
            formatter={(value: any) => value?.toString()}
          />
          <Legend wrapperStyle={{ color: '#e0e0e0' }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};
