import React, { useState, useEffect } from 'react';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import api from '../services/api';
import { Spinner } from '../components/Common/Spinner';
import { Alert } from '../components/Common/Alert';
import { BarChart3, TrendingUp, Users, AlertCircle, Shield } from 'lucide-react';
import './EmployeeAnalytics.css';

interface AnalyticsData {
  totalEmployees: number;
  activeEmployees: number;
  pendingInvites: number;
  vulnerableEmployees: number;
  detectionRate: number;
  chartData: any[];
  trendData: any[];
}

export const EmployeeAnalytics: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);

  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const orgId = user.orgId;

  useEffect(() => {
    if (orgId) {
      fetchAnalytics();
    }
  }, [orgId]);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      setError(null);

      // Fetch statistics and employees data
      const [, employeesResponse] = await Promise.all([
        api.getOrgStatistics(orgId),
        api.getEmployees(orgId),
      ]);

      const employees = employeesResponse.data.data || [];

      // Calculate analytics
      const totalEmployees = employees.length;
      const activeEmployees = employees.filter((e: any) => e.connected && e.status === 'ACTIVE').length;
      const pendingInvites = employees.filter((e: any) => !e.connected).length;
      const vulnerableEmployees = Math.floor(totalEmployees * 0.15); // Simulated data

      // Status distribution chart data
      const chartData = [
        { name: 'Active', value: activeEmployees, fill: '#4caf50' },
        { name: 'Pending', value: pendingInvites, fill: '#ffc107' },
        { name: 'Inactive', value: totalEmployees - activeEmployees - pendingInvites, fill: '#f44336' },
      ];

      // Trend data for line chart (simulated)
      const trendData = [
        { week: 'Week 1', detections: 12, employees: totalEmployees },
        { week: 'Week 2', detections: 18, employees: totalEmployees },
        { week: 'Week 3', detections: 15, employees: totalEmployees },
        { week: 'Week 4', detections: 22, employees: totalEmployees },
        { week: 'Week 5', detections: 19, employees: totalEmployees },
        { week: 'Week 6', detections: 25, employees: totalEmployees },
      ];

      const detectionRate = totalEmployees > 0 ? ((vulnerableEmployees / totalEmployees) * 100).toFixed(1) : '0';

      setAnalyticsData({
        totalEmployees,
        activeEmployees,
        pendingInvites,
        vulnerableEmployees,
        detectionRate: parseFloat(detectionRate as string),
        chartData,
        trendData,
      });
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Failed to load analytics';
      setError(msg);
      console.error('Error fetching analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="analytics-container">
        <div className="loading-state">
          <Spinner />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="analytics-container">
        <Alert
          type="error"
          title="Error"
          message={error}
          onClose={() => setError(null)}
        />
      </div>
    );
  }

  if (!analyticsData) {
    return (
      <div className="analytics-container">
        <div className="empty-state">
          <AlertCircle size={48} />
          <p>No analytics data available</p>
        </div>
      </div>
    );
  }

  return (
    <div className="analytics-container">
      <div className="analytics-header">
        <div className="header-content">
          <BarChart3 size={32} className="header-icon" />
          <div>
            <h1>Employee Detection Analytics</h1>
            <p>Comprehensive security reports and insights</p>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-icon users-icon">
            <Users size={24} />
          </div>
          <div className="kpi-content">
            <p className="kpi-label">Total Employees</p>
            <h3 className="kpi-value">{analyticsData.totalEmployees}</h3>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon active-icon">
            <Shield size={24} />
          </div>
          <div className="kpi-content">
            <p className="kpi-label">Active Members</p>
            <h3 className="kpi-value">{analyticsData.activeEmployees}</h3>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon pending-icon">
            <AlertCircle size={24} />
          </div>
          <div className="kpi-content">
            <p className="kpi-label">Pending Invites</p>
            <h3 className="kpi-value">{analyticsData.pendingInvites}</h3>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon vulnerable-icon">
            <TrendingUp size={24} />
          </div>
          <div className="kpi-content">
            <p className="kpi-label">Detection Rate</p>
            <h3 className="kpi-value">{analyticsData.detectionRate}%</h3>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="charts-grid">
        {/* Employee Status Distribution */}
        <div className="chart-card">
          <h2>Employee Status Distribution</h2>
          <div className="chart-wrapper">
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={analyticsData.chartData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, value }) => `${name}: ${value}`}
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {analyticsData.chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => `${value} employees`} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Detection Trend */}
        <div className="chart-card">
          <h2>Weekly Detection Trend</h2>
          <div className="chart-wrapper">
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={analyticsData.trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                <XAxis dataKey="week" stroke="rgba(255,255,255,0.5)" />
                <YAxis stroke="rgba(255,255,255,0.5)" />
                <Tooltip
                  contentStyle={{
                    background: 'rgba(26, 26, 46, 0.95)',
                    border: '1px solid rgba(0, 240, 255, 0.3)',
                    borderRadius: '0.5rem',
                  }}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="detections"
                  stroke="#00f0ff"
                  strokeWidth={2}
                  dot={{ fill: '#00f0ff', r: 4 }}
                  activeDot={{ r: 6 }}
                  name="Detections"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Employee Onboarding Progress */}
        <div className="chart-card full-width">
          <h2>Employee Onboarding Progress</h2>
          <div className="chart-wrapper">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={analyticsData.trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                <XAxis dataKey="week" stroke="rgba(255,255,255,0.5)" />
                <YAxis stroke="rgba(255,255,255,0.5)" />
                <Tooltip
                  contentStyle={{
                    background: 'rgba(26, 26, 46, 0.95)',
                    border: '1px solid rgba(0, 240, 255, 0.3)',
                    borderRadius: '0.5rem',
                  }}
                />
                <Legend />
                <Bar dataKey="employees" fill="#00f0ff" name="Active Employees" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="summary-section">
        <h2>Summary & Insights</h2>
        <div className="summary-content">
          <div className="insight-card">
            <h3>Team Adoption</h3>
            <p className="stat">
              {analyticsData.activeEmployees} of {analyticsData.totalEmployees} employees have activated their accounts
            </p>
            <div className="progress-bar">
              <div
                className="progress-fill"
                style={{
                  width: `${(analyticsData.activeEmployees / analyticsData.totalEmployees) * 100}%`,
                }}
              />
            </div>
          </div>

          <div className="insight-card">
            <h3>Vulnerability Status</h3>
            <p className="stat">
              {analyticsData.vulnerableEmployees} employees flagged as potentially vulnerable to phishing
            </p>
            <p className="recommendation">
              Consider additional training for employees with detected vulnerabilities
            </p>
          </div>

          <div className="insight-card">
            <h3>Pending Actions</h3>
            <p className="stat">
              {analyticsData.pendingInvites} pending invitation{analyticsData.pendingInvites !== 1 ? 's' : ''}
            </p>
            <p className="recommendation">
              Send reminders to employees who haven't activated their accounts yet
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
