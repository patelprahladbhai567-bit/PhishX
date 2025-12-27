import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface ScanTrendChartProps {
  data: Array<{
    date: string;
    count: number;
  }>;
  title?: string;
}

export const ScanTrendChart: React.FC<ScanTrendChartProps> = ({
  data,
  title = 'Scan Trends',
}) => {
  return (
    <div className="chart-container">
      <h3>{title}</h3>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={data}>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="rgba(100, 200, 255, 0.1)"
          />
          <XAxis
            dataKey="date"
            stroke="#999"
            style={{ fontSize: '12px' }}
          />
          <YAxis stroke="#999" style={{ fontSize: '12px' }} />
          <Tooltip
            contentStyle={{
              background: 'rgba(20, 20, 40, 0.9)',
              border: '1px solid rgba(100, 200, 255, 0.3)',
              borderRadius: '6px',
            }}
            labelStyle={{ color: '#e0e0e0' }}
          />
          <Line
            type="monotone"
            dataKey="count"
            stroke="#64c8ff"
            strokeWidth={2}
            dot={{ fill: '#64c8ff', r: 4 }}
            activeDot={{ r: 6 }}
            isAnimationActive={true}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};
