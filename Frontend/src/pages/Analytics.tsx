import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { Spinner } from '../components/Common/Spinner';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import './Analytics.css';

interface TopUser {
  userId: string;
  name: string;
  email: string;
  critical: number;
  high: number;
  medium: number;
  low: number;
  totalMalicious: number;
}

interface OrganizationAnalytics {
  organization?: { name: string };
  summary: {
    totalUsers: number;
    activeUsers: number;
    inactiveUsers: number;
    adminCount: number;
    userCount: number;
    connectedUsers: number;
    activationRate: string;
    pushoverConfiguredUsers: number;
    recentUsersLast7Days: number;
  };
  integrations: {
    total: number;
    active: number;
    byProvider: Record<string, number>;
  };
  users: Array<{
    id: string;
    email: string;
    role: string;
    integrationCount: number;
    providers: string[];
    status: string;
  }>;
}

export const AnalyticsPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [analyticsData, setAnalyticsData] = useState<OrganizationAnalytics | null>(null);
  const [topUsers, setTopUsers] = useState<TopUser[]>([]);
  const [allUsers, setAllUsers] = useState<TopUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    fetchAllAnalytics();
  }, []);

  const fetchAllAnalytics = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const analyticsResponse = await api.getOrgAnalyticsReport();
      setAnalyticsData(analyticsResponse.data);
      
      const topUsersResponse = await api.getTopUsersByRisk();
      if (topUsersResponse?.data?.data?.topUsers) {
        setTopUsers(topUsersResponse.data.data.topUsers.slice(0, 10));
      }
      if (topUsersResponse?.data?.data?.allUsers) {
        setAllUsers(topUsersResponse.data.data.allUsers);
      }
    } catch (err: any) {
      console.error('Analytics fetch error:', err);
      setError(err?.response?.data?.error || 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  const downloadCSV = () => {
    try {
      const headers = ['Rank', 'Name', 'Email', 'Critical', 'High', 'Medium', 'Low', 'Total'];
      const rows = allUsers.map((user, idx) => [
        idx + 1,
        user.name,
        user.email,
        user.critical || 0,
        user.high || 0,
        user.medium || 0,
        user.low || 0,
        user.totalMalicious
      ]);

      const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `analytics-all-users-${selectedDate}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('CSV download error:', err);
    }
  };

  const downloadPDF = async () => {
    try {
      const element = document.getElementById('analytics-content');
      if (!element) return;

      const canvas = await html2canvas(element);
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgData = canvas.toDataURL('image/png');
      
      pdf.addImage(imgData, 'PNG', 10, 10, 190, 277);
      pdf.save(`analytics-${selectedDate}.pdf`);
    } catch (err) {
      console.error('PDF download error:', err);
    }
  };

  if (loading) {
    return <Spinner fullscreen message="Loading analytics..." />;
  }

  if (error || !analyticsData) {
    return (
      <div style={{ padding: '2rem', color: 'red' }}>
        <p>{error || 'Failed to load analytics'}</p>
        <button onClick={fetchAllAnalytics}>Retry</button>
      </div>
    );
  }

  const criticalChartData = topUsers.map(user => ({
    name: user.name.split(' ')[0],
    critical: user.critical || 0
  }));

  const highChartData = topUsers.map(user => ({
    name: user.name.split(' ')[0],
    high: user.high || 0
  }));

  const providerData = Object.entries(analyticsData.integrations.byProvider).map(([name, value]) => ({
    name,
    value
  }));

  return (
    <div style={{ padding: '2rem', backgroundColor: '#111827', minHeight: '100vh' }}>
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ color: '#fff', marginBottom: '0.5rem' }}>📊 Analytics Dashboard</h1>
        <p style={{ color: '#9ca3af' }}>{analyticsData.organization?.name || 'Organization'}</p>
      </div>

      <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', alignItems: 'center' }}>
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          style={{
            padding: '0.5rem',
            borderRadius: '4px',
            border: '1px solid #374151',
            backgroundColor: '#1f2937',
            color: '#fff',
            fontWeight: 500
          }}
        />
        <button 
          onClick={downloadCSV} 
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: '#3b82f6',
            color: '#fff',
            border: 'none',
            borderRadius: '0.5rem',
            cursor: 'pointer',
            fontWeight: 500
          }}
        >
          📥 Download CSV
        </button>
        <button 
          onClick={downloadPDF}
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: '#10b981',
            color: '#fff',
            border: 'none',
            borderRadius: '0.5rem',
            cursor: 'pointer',
            fontWeight: 500
          }}
        >
          📄 Download PDF
        </button>
      </div>

      <div id="analytics-content">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '2rem' }}>
          <div style={{ padding: '1.5rem', backgroundColor: '#1f2937', borderRadius: '0.75rem', border: '1px solid #374151' }}>
            <div style={{ color: '#9ca3af', fontSize: '0.875rem', marginBottom: '0.5rem' }}>Total Users</div>
            <div style={{ color: '#fff', fontSize: '2rem', fontWeight: 'bold' }}>{analyticsData.summary.totalUsers}</div>
          </div>
          <div style={{ padding: '1.5rem', backgroundColor: '#1f2937', borderRadius: '0.75rem', border: '1px solid #374151' }}>
            <div style={{ color: '#9ca3af', fontSize: '0.875rem', marginBottom: '0.5rem' }}>Active Users</div>
            <div style={{ color: '#fff', fontSize: '2rem', fontWeight: 'bold' }}>{analyticsData.summary.activeUsers}</div>
          </div>
          <div style={{ padding: '1.5rem', backgroundColor: '#1f2937', borderRadius: '0.75rem', border: '1px solid #374151' }}>
            <div style={{ color: '#9ca3af', fontSize: '0.875rem', marginBottom: '0.5rem' }}>Connected Users</div>
            <div style={{ color: '#fff', fontSize: '2rem', fontWeight: 'bold' }}>{analyticsData.summary.connectedUsers}</div>
          </div>
          <div style={{ padding: '1.5rem', backgroundColor: '#1f2937', borderRadius: '0.75rem', border: '1px solid #374151' }}>
            <div style={{ color: '#9ca3af', fontSize: '0.875rem', marginBottom: '0.5rem' }}>Integrations</div>
            <div style={{ color: '#fff', fontSize: '2rem', fontWeight: 'bold' }}>{analyticsData.integrations.total}</div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '2rem', marginBottom: '2rem' }}>
          <div style={{ padding: '2rem', backgroundColor: '#1f2937', borderRadius: '0.75rem', border: '1px solid #374151' }}>
            <h3 style={{ color: '#fff', marginBottom: '1rem' }}>🔴 Critical Threats</h3>
            {criticalChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={350}>
                <BarChart data={criticalChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis dataKey="name" stroke="#9ca3af" />
                  <YAxis stroke="#9ca3af" />
                  <Tooltip contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '0.5rem' }} />
                  <Bar dataKey="critical" fill="#dc2626" name="Critical" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p style={{ color: '#9ca3af' }}>No data available</p>
            )}
          </div>

          <div style={{ padding: '2rem', backgroundColor: '#1f2937', borderRadius: '0.75rem', border: '1px solid #374151' }}>
            <h3 style={{ color: '#fff', marginBottom: '1rem' }}>🟠 High Risk Threats</h3>
            {highChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={350}>
                <BarChart data={highChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis dataKey="name" stroke="#9ca3af" />
                  <YAxis stroke="#9ca3af" />
                  <Tooltip contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '0.5rem' }} />
                  <Bar dataKey="high" fill="#f97316" name="High" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p style={{ color: '#9ca3af' }}>No data available</p>
            )}
          </div>

          <div style={{ padding: '2rem', backgroundColor: '#1f2937', borderRadius: '0.75rem', border: '1px solid #374151' }}>
            <h3 style={{ color: '#fff', marginBottom: '1rem' }}>🔗 Email Providers</h3>
            {providerData.length > 0 ? (
              <ResponsiveContainer width="100%" height={350}>
                <BarChart data={providerData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis dataKey="name" stroke="#9ca3af" />
                  <YAxis stroke="#9ca3af" />
                  <Tooltip contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '0.5rem' }} />
                  <Bar dataKey="value" fill="#3b82f6" name="Count" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p style={{ color: '#9ca3af' }}>No integrations</p>
            )}
          </div>
        </div>

        <div style={{ padding: '2rem', backgroundColor: '#1f2937', borderRadius: '0.75rem', border: '1px solid #374151' }}>
          <h3 style={{ color: '#fff', marginBottom: '1rem' }}>👥 Top 10 Users by Risk</h3>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #374151' }}>
                <th style={{ padding: '0.75rem', textAlign: 'left', color: '#9ca3af', fontWeight: 600 }}>Rank</th>
                <th style={{ padding: '0.75rem', textAlign: 'left', color: '#9ca3af', fontWeight: 600 }}>Name</th>
                <th style={{ padding: '0.75rem', textAlign: 'left', color: '#9ca3af', fontWeight: 600 }}>Email</th>
                <th style={{ padding: '0.75rem', textAlign: 'center', color: '#9ca3af', fontWeight: 600 }}>Critical</th>
                <th style={{ padding: '0.75rem', textAlign: 'center', color: '#9ca3af', fontWeight: 600 }}>High</th>
                <th style={{ padding: '0.75rem', textAlign: 'center', color: '#9ca3af', fontWeight: 600 }}>Medium</th>
                <th style={{ padding: '0.75rem', textAlign: 'center', color: '#9ca3af', fontWeight: 600 }}>Low</th>
                <th style={{ padding: '0.75rem', textAlign: 'center', color: '#9ca3af', fontWeight: 600 }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {topUsers.map((user, idx) => (
                <tr key={user.userId} style={{ borderBottom: '1px solid #374151' }}>
                  <td style={{ padding: '0.75rem', color: '#fff' }}>#{idx + 1}</td>
                  <td style={{ padding: '0.75rem', color: '#fff', fontWeight: 500 }}>{user.name}</td>
                  <td style={{ padding: '0.75rem', color: '#9ca3af' }}>{user.email}</td>
                  <td style={{ padding: '0.75rem', textAlign: 'center', color: '#dc2626', fontWeight: 'bold' }}>{user.critical || 0}</td>
                  <td style={{ padding: '0.75rem', textAlign: 'center', color: '#f97316', fontWeight: 'bold' }}>{user.high || 0}</td>
                  <td style={{ padding: '0.75rem', textAlign: 'center', color: '#eab308', fontWeight: 'bold' }}>{user.medium || 0}</td>
                  <td style={{ padding: '0.75rem', textAlign: 'center', color: '#6b7280', fontWeight: 'bold' }}>{user.low || 0}</td>
                  <td style={{ padding: '0.75rem', textAlign: 'center', color: '#3b82f6' }}>{user.totalMalicious}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsPage;
