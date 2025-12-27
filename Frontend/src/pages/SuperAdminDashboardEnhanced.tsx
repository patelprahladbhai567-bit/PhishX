import React, { useState, useEffect } from 'react';
import {
  Users,
  Building2,
  Settings,
  BarChart3,
  Shield,
  Activity,
  AlertTriangle,
  LogOut,
  TrendingUp,
  Plus,
  Trash2,
  Eye,
  Search,
  CheckCircle,
  XCircle
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useSuperAdminStore } from '../store/superAdminStore';
import { Spinner } from '../components/Common/Spinner';
import './SuperAdminDashboardEnhanced.css';

export const SuperAdminDashboardEnhanced: React.FC = () => {
  const navigate = useNavigate();
  const {
    organizations,
    dashboardData,
    loading,
    error,
    success,
    allUsers,
    fetchDashboard,
    fetchAllOrganizations,
    fetchAllUsers,
    deleteOrganization,
    createOrganization,
    createSuperAdmin,
    clearError,
    clearSuccess,
  } = useSuperAdminStore();

  // Check authentication on mount
  useEffect(() => {
    const token = localStorage.getItem('authToken');
    const userRole = localStorage.getItem('userRole');
    
    console.log('🔍 Auth Check:', { token: !!token, userRole });
    
    if (!token || userRole !== 'SUPER_ADMIN') {
      console.error('❌ Not authenticated as SUPER_ADMIN, redirecting to login');
      navigate('/super-admin/login', { replace: true });
      return;
    }
  }, [navigate]);

  const [activeTab, setActiveTab] = useState<'overview' | 'organizations' | 'users' | 'analytics' | 'settings'>('overview');
  const [showCreateOrgModal, setShowCreateOrgModal] = useState(false);
  const [showCreateAdminModal, setShowCreateAdminModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'users' | 'active' | 'inactive'>('users');
  const [userFilter, setUserFilter] = useState<'all' | 'super_admin' | 'active' | 'pushover'>('all');
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [newOrgData, setNewOrgData] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    country: '',
    password: '',
    fullName: '',
  });
  const [newAdminData, setNewAdminData] = useState({
    email: '',
    password: '',
    name: '',
  });

  // Load dashboard on mount
  useEffect(() => {
    fetchDashboard();
    fetchAllOrganizations();
  }, []);


  // Auto clear error/success messages
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => clearError(), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => clearSuccess(), 5000);
      return () => clearTimeout(timer);
    }
  }, [success]);

  const handleLogout = () => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
    localStorage.removeItem('userRole');
    navigate('/super-admin/login');
  };

  const handleCreateOrganization = async (e: React.FormEvent) => {
    e.preventDefault();
    await createOrganization(newOrgData);
    if (!error) {
      setShowCreateOrgModal(false);
      setNewOrgData({ name: '', email: '', phone: '', address: '', city: '', country: '', password: '', fullName: '' });
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createSuperAdmin(newAdminData);
      setShowCreateAdminModal(false);
      setNewAdminData({ email: '', password: '', name: '' });
    } catch (err) {
      console.error('Error creating super admin:', err);
    }
  };

  const handleDeleteOrganization = async (orgId: string) => {
    if (window.confirm('Are you sure you want to delete this organization?')) {
      await deleteOrganization(orgId);
    }
  };

  const handleViewOrganization = async (orgId: string) => {
    // Placeholder for viewing organization details
    console.log('View organization:', orgId);
  };

  const filteredOrganizations = organizations.filter((org) =>
    org.status === 'ACTIVE' && (
      org.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      org.email?.toLowerCase().includes(searchQuery.toLowerCase())
    )
  );
  
  // Debug logging
  useEffect(() => {
    if (organizations.length > 0) {
      console.log('🔍 Organizations in component:', organizations);
      console.log('🔍 Filtered organizations:', filteredOrganizations);
      filteredOrganizations.forEach(org => {
        console.log(`  ${org.name}: scanCount=${org.scanCount}, employeeCount=${org.employeeCount}`);
      });
    }
  }, [organizations, filteredOrganizations]);

  return (
    <div className="super-admin-dashboard-enhanced">
      {/* Header */}
      <div className="dashboard-header">
        <div className="header-content">
          <div className="header-title">
            <Shield size={32} className="header-icon" />
            <div>
              <h1>PhishX - Super Admin Dashboard</h1>
              <p>Global System Control & Monitoring</p>
            </div>
          </div>
          <button onClick={handleLogout} className="btn-logout">
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </div>

      {/* Notifications */}
      {error && (
        <div className="alert alert-error">
          <AlertTriangle size={18} />
          <span>{error}</span>
          <button onClick={clearError}>✕</button>
        </div>
      )}
      {success && (
        <div className="alert alert-success">
          <Activity size={18} />
          <span>{success}</span>
          <button onClick={clearSuccess}>✕</button>
        </div>
      )}

      {/* Tab Navigation */}
      <div className="tab-navigation">
        <button
          className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          <BarChart3 size={18} />
          Overview
        </button>
        <button
          className={`tab-btn ${activeTab === 'organizations' ? 'active' : ''}`}
          onClick={() => setActiveTab('organizations')}
        >
          <Building2 size={18} />
          Organizations
        </button>
        <button
          className={`tab-btn ${activeTab === 'users' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('users');
            fetchAllUsers();
          }}
        >
          <Users size={18} />
          Users
        </button>
        <button
          className={`tab-btn ${activeTab === 'analytics' ? 'active' : ''}`}
          onClick={() => setActiveTab('analytics')}
        >
          <TrendingUp size={18} />
          Analytics
        </button>
        <button
          className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => setActiveTab('settings')}
        >
          <Settings size={18} />
          Settings
        </button>
      </div>

      {/* Content */}
      <div className="dashboard-content">
        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="tab-content">
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-icon org">
                  <Building2 />
                </div>
                <div className="stat-info">
                  <h3>Total Organizations</h3>
                  <p className="stat-value">{dashboardData?.summary?.totalOrganizations || 0}</p>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon user">
                  <Users />
                </div>
                <div className="stat-info">
                  <h3>Total Employees</h3>
                  <p className="stat-value">{dashboardData?.summary?.totalEmployees || 0}</p>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon scan">
                  <Activity />
                </div>
                <div className="stat-info">
                  <h3>Total Scans</h3>
                  <p className="stat-value">{dashboardData?.summary?.totalScans || 0}</p>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon admin">
                  <Shield />
                </div>
                <div className="stat-info">
                  <h3>Super Admins</h3>
                  <p className="stat-value">{dashboardData?.summary?.adminCount || 1}</p>
                </div>
              </div>
            </div>

            {/* Risk Distribution */}
            <div className="section">
              <h2>Risk Distribution</h2>
              <div className="risk-distribution">
                {dashboardData?.riskDistribution && Object.entries(dashboardData.riskDistribution).map(([risk, count]) => (
                  <div key={risk} className="risk-item">
                    <span className={`risk-label risk-${risk.toLowerCase()}`}>{risk}</span>
                    <span className="risk-count">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Organizations Tab */}
        {activeTab === 'organizations' && (
          <div className="tab-content">
            <div className="section-header">
              <h2>Organizations Management</h2>
              <button
                className="btn btn-primary"
                onClick={() => setShowCreateOrgModal(true)}
              >
                <Plus size={18} />
                Create Organization
              </button>
            </div>

            {/* Search and Filter */}
            <div className="search-bar">
              <Search size={18} />
              <input
                type="text"
                placeholder="Search organizations..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {/* Organizations List */}
            <div className="organizations-grid">
              {loading ? (
                <div className="loading-container">
                  <Spinner />
                </div>
              ) : filteredOrganizations.length > 0 ? (
                filteredOrganizations.map((org) => (
                  <div key={org.id} className="org-card">
                    <div className="org-header">
                      <h3>{org.name}</h3>
                      <div className="org-actions">
                        <button
                          className="btn-icon"
                          onClick={() => handleViewOrganization(org.id)}
                          title="View details"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          className="btn-icon"
                          onClick={() => handleDeleteOrganization(org.id)}
                          title="Delete organization"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                    <div className="org-details">
                      <p><strong>Admin Email:</strong> <span style={{ color: org.adminEmail && org.adminEmail !== 'N/A' ? '#00ff88' : '#888' }}>{org.adminEmail || 'N/A'}</span></p>
                      <p><strong>Phone:</strong> {org.phone || 'N/A'}</p>
                      <p><strong>Address:</strong> {org.address ? `${org.address}, ${org.city || ''} ${org.country || ''}`.trim() : 'N/A'}</p>
                      <p><strong>Status:</strong> <span className={`badge status-${org.status?.toLowerCase()}`}>{org.status}</span></p>
                    </div>
                    <div className="org-stats">
                      <div className="stat">
                        <Users size={18} />
                        <span className="stat-value">{org.employeeCount || 0}</span>
                        <span className="stat-label">employees</span>
                      </div>
                      <div className="stat">
                        <Activity size={18} />
                        <span className="stat-value" style={{ color: (org.scanCount ?? 0) > 0 ? '#00ff88' : '#888' }}>
                          {org.scanCount ?? 0}
                        </span>
                        <span className="stat-label">scans</span>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <p className="no-data">No organizations found</p>
              )}
            </div>

            {/* Organizations Pushover Configuration Table */}
            <div className="section" style={{ marginTop: '40px' }}>
              <h2>📋 Push Notification Configuration Status</h2>
              <div className="organizations-table">
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #0f3460' }}>
                      <th style={{ 
                        padding: '15px', 
                        textAlign: 'left', 
                        color: '#00ff88',
                        fontWeight: '600',
                        width: '25%'
                      }}>Organization Name</th>
                      <th style={{ 
                        padding: '15px', 
                        textAlign: 'center', 
                        color: '#00ff88',
                        fontWeight: '600',
                        width: '15%'
                      }}>Total Users</th>
                      <th style={{ 
                        padding: '15px', 
                        textAlign: 'center', 
                        color: '#00ff88',
                        fontWeight: '600',
                        width: '20%'
                      }}>Push Configured ✅</th>
                      <th style={{ 
                        padding: '15px', 
                        textAlign: 'center', 
                        color: '#00ff88',
                        fontWeight: '600',
                        width: '20%'
                      }}>Not Configured ❌</th>
                      <th style={{ 
                        padding: '15px', 
                        textAlign: 'center', 
                        color: '#00ff88',
                        fontWeight: '600',
                        width: '20%'
                      }}>Configuration %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrganizations.map((org) => {
                      const total = org.employeeCount || 0;
                      const configured = org.pushoverConfigured || 0;
                      const notConfigured = org.pushoverNotConfigured || 0;
                      const percentage = total > 0 ? Math.round((configured / total) * 100) : 0;
                      return (
                        <tr key={org.id} style={{ 
                          borderBottom: '1px solid #1a3a52',
                          backgroundColor: '#0a2240'
                        }}>
                          <td style={{ padding: '15px', color: '#00ff88', fontWeight: '500' }}>
                            {org.name}
                          </td>
                          <td style={{ 
                            padding: '15px', 
                            textAlign: 'center',
                            color: '#aaa',
                            fontWeight: '600'
                          }}>
                            {total}
                          </td>
                          <td style={{ 
                            padding: '15px', 
                            textAlign: 'center',
                            color: configured > 0 ? '#00ff88' : '#666',
                            fontWeight: '600'
                          }}>
                            {configured}
                          </td>
                          <td style={{ 
                            padding: '15px', 
                            textAlign: 'center',
                            color: notConfigured > 0 ? '#ff6b6b' : '#666',
                            fontWeight: '600'
                          }}>
                            {notConfigured}
                          </td>
                          <td style={{ 
                            padding: '15px', 
                            textAlign: 'center',
                            color: percentage >= 80 ? '#00ff88' : percentage >= 50 ? '#ffaa00' : '#ff6b6b',
                            fontWeight: '600'
                          }}>
                            <div style={{
                              background: '#1a1a2e',
                              padding: '8px 12px',
                              borderRadius: '6px',
                              display: 'inline-block',
                              minWidth: '80px'
                            }}>
                              {percentage}%
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Users Tab */}
        {activeTab === 'users' && (
          <div className="tab-content">
            <div className="section-header">
              <h2>System Users Management</h2>
              <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
                <div className="search-bar" style={{ flex: 1, minWidth: '250px' }}>
                  <Search size={18} />
                  <input
                    type="text"
                    placeholder="Search by email or name..."
                    value={userSearchQuery}
                    onChange={(e) => setUserSearchQuery(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Filter Buttons */}
            <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
              <button
                className={`btn ${userFilter === 'all' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setUserFilter('all')}
                style={{ fontSize: '14px', padding: '8px 16px' }}
              >
                All Users ({allUsers?.length || 0})
              </button>
              <button
                className={`btn ${userFilter === 'super_admin' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setUserFilter('super_admin')}
                style={{ fontSize: '14px', padding: '8px 16px' }}
              >
                Super Admins ({allUsers?.filter((u: any) => u.role === 'SUPER_ADMIN').length || 0})
              </button>
              <button
                className={`btn ${userFilter === 'active' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setUserFilter('active')}
                style={{ fontSize: '14px', padding: '8px 16px' }}
              >
                Active Only ({allUsers?.filter((u: any) => u.status === 'ACTIVE').length || 0})
              </button>
              <button
                className={`btn ${userFilter === 'pushover' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setUserFilter('pushover')}
                style={{ fontSize: '14px', padding: '8px 16px' }}
              >
                Pushover Configured ({allUsers?.filter((u: any) => u.pushoverUserKey).length || 0})
              </button>
            </div>

            {/* Users Table */}
            <div className="organizations-table">
              {loading ? (
                <div className="loading-container">
                  <Spinner />
                </div>
              ) : allUsers && allUsers.length > 0 ? (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #0f3460' }}>
                      <th style={{ 
                        padding: '15px', 
                        textAlign: 'left', 
                        color: '#00ff88',
                        fontWeight: '600',
                        width: '25%'
                      }}>Email</th>
                      <th style={{ 
                        padding: '15px', 
                        textAlign: 'left', 
                        color: '#00ff88',
                        fontWeight: '600',
                        width: '15%'
                      }}>Name</th>
                      <th style={{ 
                        padding: '15px', 
                        textAlign: 'center', 
                        color: '#00ff88',
                        fontWeight: '600',
                        width: '12%'
                      }}>Role</th>
                      <th style={{ 
                        padding: '15px', 
                        textAlign: 'center', 
                        color: '#00ff88',
                        fontWeight: '600',
                        width: '10%'
                      }}>Status</th>
                      <th style={{ 
                        padding: '15px', 
                        textAlign: 'center', 
                        color: '#00ff88',
                        fontWeight: '600',
                        width: '12%'
                      }}>Pushover</th>
                      <th style={{ 
                        padding: '15px', 
                        textAlign: 'left', 
                        color: '#00ff88',
                        fontWeight: '600',
                        width: '15%'
                      }}>Organization</th>
                      <th style={{ 
                        padding: '15px', 
                        textAlign: 'center', 
                        color: '#00ff88',
                        fontWeight: '600',
                        width: '11%'
                      }}>Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allUsers
                      .filter((user: any) => {
                        // Apply role filter
                        if (userFilter === 'super_admin' && user.role !== 'SUPER_ADMIN') return false;
                        if (userFilter === 'active' && user.status !== 'ACTIVE') return false;
                        if (userFilter === 'pushover' && !user.pushoverUserKey) return false;
                        
                        // Apply search filter
                        const searchLower = userSearchQuery.toLowerCase();
                        return (
                          user.email.toLowerCase().includes(searchLower) ||
                          (user.name && user.name.toLowerCase().includes(searchLower))
                        );
                      })
                      .map((user: any) => (
                        <tr 
                          key={user.id}
                          style={{
                            borderBottom: '1px solid #1a1a2e',
                            backgroundColor: 'transparent',
                            transition: 'background-color 0.2s'
                          }}
                          onMouseEnter={(e) => {
                            (e.currentTarget as HTMLTableRowElement).style.backgroundColor = '#0a1929';
                          }}
                          onMouseLeave={(e) => {
                            (e.currentTarget as HTMLTableRowElement).style.backgroundColor = 'transparent';
                          }}
                        >
                          <td style={{ padding: '15px', color: '#fff' }}>
                            <strong>{user.email}</strong>
                          </td>
                          <td style={{ padding: '15px', color: '#aaa' }}>
                            {user.name || '-'}
                          </td>
                          <td style={{ padding: '15px', textAlign: 'center' }}>
                            {user.role === 'SUPER_ADMIN' ? (
                              <div style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                backgroundColor: 'rgba(255, 193, 7, 0.2)',
                                color: '#ffc107',
                                padding: '6px 12px',
                                borderRadius: '6px',
                                fontWeight: '600',
                                fontSize: '13px'
                              }}>
                                <Shield size={14} />
                                SUPER_ADMIN
                              </div>
                            ) : (
                              <div style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                backgroundColor: 'rgba(100, 150, 255, 0.2)',
                                color: '#6496ff',
                                padding: '6px 12px',
                                borderRadius: '6px',
                                fontSize: '13px'
                              }}>
                                {user.role || 'MEMBER'}
                              </div>
                            )}
                          </td>
                          <td style={{ padding: '15px', textAlign: 'center' }}>
                            {user.status === 'ACTIVE' ? (
                              <div style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                backgroundColor: 'rgba(0, 255, 136, 0.1)',
                                color: '#00ff88',
                                padding: '6px 12px',
                                borderRadius: '6px',
                                fontSize: '13px'
                              }}>
                                <CheckCircle size={14} />
                                ACTIVE
                              </div>
                            ) : (
                              <div style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                backgroundColor: 'rgba(128, 128, 128, 0.2)',
                                color: '#888',
                                padding: '6px 12px',
                                borderRadius: '6px',
                                fontSize: '13px'
                              }}>
                                <XCircle size={14} />
                                INACTIVE
                              </div>
                            )}
                          </td>
                          <td style={{ padding: '15px', textAlign: 'center' }}>
                            {user.pushoverUserKey ? (
                              <div style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                color: '#00ff88',
                                fontSize: '13px'
                              }}>
                                <CheckCircle size={14} />
                                Yes
                              </div>
                            ) : (
                              <div style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                color: '#888',
                                fontSize: '13px'
                              }}>
                                <XCircle size={14} />
                                No
                              </div>
                            )}
                          </td>
                          <td style={{ padding: '15px', color: '#aaa' }}>
                            {user.organization?.name || '-'}
                          </td>
                          <td style={{ padding: '15px', textAlign: 'center', color: '#aaa', fontSize: '13px' }}>
                            {user.createdAt 
                              ? new Date(user.createdAt).toLocaleDateString() 
                              : '-'}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              ) : (
                <p className="no-data">No users found</p>
              )}
            </div>
          </div>
        )}

        {/* Analytics Tab */}
        {activeTab === 'analytics' && (
          <div className="tab-content">
            <h2>Organization Analytics</h2>
            
            {/* Organization Users Bar Chart */}
            <div className="analytics-section">
              <h3>📊 Organization User Distribution</h3>
              <p className="info-text">Total users per organization (Active and Inactive)</p>
              {organizations.filter(org => org.status === 'ACTIVE').length > 0 ? (
                <div style={{ width: '100%', height: 400 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={organizations
                        .filter(org => org.status === 'ACTIVE')
                        .map(org => ({
                          name: org.name.length > 15 ? org.name.substring(0, 12) + '...' : org.name,
                          fullName: org.name,
                          totalUsers: org.employeeCount || 0,
                          activeUsers: org.activeCount || 0,
                          inactiveUsers: (org.employeeCount || 0) - (org.activeCount || 0),
                          scans: org.scanCount || 0,
                        }))}
                      margin={{ top: 20, right: 30, left: 0, bottom: 60 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                      <XAxis 
                        dataKey="name" 
                        angle={-45} 
                        textAnchor="end" 
                        height={100}
                        tick={{ fill: '#aaa', fontSize: 12 }}
                      />
                      <YAxis tick={{ fill: '#aaa' }} />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: '#1a1a2e', 
                          border: '1px solid #0f3460',
                          borderRadius: '8px',
                          color: '#00ff88'
                        }}
                        formatter={(value: any) => value.toString()}
                        labelFormatter={(label: any) => {
                          const org = organizations.find(o => 
                            o.name === label || o.name.substring(0, 12) === label?.substring(0, 12)
                          );
                          return org?.name || label;
                        }}
                      />
                      <Legend />
                      <Bar dataKey="activeUsers" stackId="a" fill="#00ff88" name="Active Users" radius={[8, 8, 0, 0]} />
                      <Bar dataKey="inactiveUsers" stackId="a" fill="#ff4444" name="Inactive Users" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '40px', color: '#888' }}>
                  <p>No organizations data available</p>
                </div>
              )}
            </div>

            {/* Organizations Table with User Status */}
            <div className="analytics-section" style={{ marginTop: '40px' }}>
              <h3>📋 Organization Details - User Status</h3>
              <div className="section-header" style={{ marginBottom: '20px' }}>
                <div className="search-bar" style={{ flex: 1 }}>
                  <Search size={18} />
                  <input
                    type="text"
                    placeholder="Search organizations..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <div style={{ marginLeft: '20px' }}>
                  <label htmlFor="sortBy" style={{ marginRight: '10px', color: '#aaa' }}>Sort by:</label>
                  <select
                    id="sortBy"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    style={{
                      padding: '8px 12px',
                      backgroundColor: '#0f3460',
                      color: '#00ff88',
                      border: '1px solid #0f3460',
                      borderRadius: '6px',
                      cursor: 'pointer'
                    }}
                  >
                    <option value="users">Total Users</option>
                    <option value="active">Active Users</option>
                    <option value="inactive">Inactive Users</option>
                  </select>
                </div>
              </div>

              <div className="organizations-table">
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #0f3460' }}>
                      <th style={{ 
                        padding: '15px', 
                        textAlign: 'left', 
                        color: '#00ff88',
                        fontWeight: '600',
                        width: '25%'
                      }}>Organization Name</th>
                      <th style={{ 
                        padding: '15px', 
                        textAlign: 'center', 
                        color: '#00ff88',
                        fontWeight: '600',
                        width: '15%'
                      }}>Total Users</th>
                      <th style={{ 
                        padding: '15px', 
                        textAlign: 'center', 
                        color: '#00ff88',
                        fontWeight: '600',
                        width: '15%'
                      }}>
                        <CheckCircle size={16} style={{ display: 'inline-block', marginRight: '5px' }} />
                        Active
                      </th>
                      <th style={{ 
                        padding: '15px', 
                        textAlign: 'center', 
                        color: '#00ff88',
                        fontWeight: '600',
                        width: '15%'
                      }}>
                        <XCircle size={16} style={{ display: 'inline-block', marginRight: '5px' }} />
                        Inactive
                      </th>
                      <th style={{ 
                        padding: '15px', 
                        textAlign: 'center', 
                        color: '#00ff88',
                        fontWeight: '600',
                        width: '20%'
                      }}>Activity %</th>
                      <th style={{ 
                        padding: '15px', 
                        textAlign: 'center', 
                        color: '#00ff88',
                        fontWeight: '600',
                        width: '10%'
                      }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrganizations
                      .sort((a, b) => {
                        if (sortBy === 'users') {
                          return (b.employeeCount || 0) - (a.employeeCount || 0);
                        } else if (sortBy === 'active') {
                          return (b.activeCount || 0) - (a.activeCount || 0);
                        } else {
                          const inactiveA = (a.employeeCount || 0) - (a.activeCount || 0);
                          const inactiveB = (b.employeeCount || 0) - (b.activeCount || 0);
                          return inactiveB - inactiveA;
                        }
                      })
                      .map((org) => {
                        const activeCount = org.activeCount || 0;
                        const totalCount = org.employeeCount || 0;
                        const inactiveCount = totalCount - activeCount;
                        const activityPercentage = totalCount > 0 ? Math.round((activeCount / totalCount) * 100) : 0;
                        
                        return (
                          <tr 
                            key={org.id}
                            style={{
                              borderBottom: '1px solid #1a1a2e',
                              backgroundColor: 'transparent',
                              transition: 'background-color 0.2s'
                            }}
                            onMouseEnter={(e) => {
                              (e.currentTarget as HTMLTableRowElement).style.backgroundColor = '#0a1929';
                            }}
                            onMouseLeave={(e) => {
                              (e.currentTarget as HTMLTableRowElement).style.backgroundColor = 'transparent';
                            }}
                          >
                            <td style={{ padding: '15px', color: '#fff' }}>
                              <strong>{org.name}</strong>
                            </td>
                            <td style={{ padding: '15px', textAlign: 'center', color: '#00ff88' }}>
                              <strong>{totalCount}</strong>
                            </td>
                            <td style={{ padding: '15px', textAlign: 'center', color: '#00ff88' }}>
                              <div style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                backgroundColor: 'rgba(0, 255, 136, 0.1)',
                                padding: '6px 12px',
                                borderRadius: '6px'
                              }}>
                                <CheckCircle size={14} />
                                <strong>{activeCount}</strong>
                              </div>
                            </td>
                            <td style={{ padding: '15px', textAlign: 'center', color: '#ff4444' }}>
                              <div style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                backgroundColor: 'rgba(255, 68, 68, 0.1)',
                                padding: '6px 12px',
                                borderRadius: '6px'
                              }}>
                                <XCircle size={14} />
                                <strong>{inactiveCount}</strong>
                              </div>
                            </td>
                            <td style={{ padding: '15px', textAlign: 'center' }}>
                              <div style={{
                                display: 'inline-block',
                                width: '100%',
                                backgroundColor: '#1a1a2e',
                                borderRadius: '6px',
                                overflow: 'hidden'
                              }}>
                                <div style={{
                                  width: `${activityPercentage}%`,
                                  backgroundColor: activityPercentage >= 80 ? '#00ff88' : activityPercentage >= 50 ? '#ffaa00' : '#ff4444',
                                  padding: '4px 0',
                                  textAlign: 'center',
                                  color: '#000',
                                  fontWeight: 'bold',
                                  fontSize: '12px'
                                }}>
                                  {activityPercentage > 0 ? `${activityPercentage}%` : '0%'}
                                </div>
                              </div>
                            </td>
                            <td style={{ padding: '15px', textAlign: 'center' }}>
                              <span style={{
                                padding: '6px 12px',
                                borderRadius: '6px',
                                backgroundColor: org.status === 'ACTIVE' ? 'rgba(0, 255, 136, 0.2)' : 'rgba(255, 68, 68, 0.2)',
                                color: org.status === 'ACTIVE' ? '#00ff88' : '#ff4444',
                                fontSize: '12px',
                                fontWeight: '600'
                              }}>
                                {org.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
                {filteredOrganizations.length === 0 && (
                  <div style={{ textAlign: 'center', padding: '40px', color: '#888' }}>
                    <p>No organizations found matching your search</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === 'settings' && (
          <div className="tab-content">
            <div className="section-header">
              <h2>System Settings</h2>
              <button
                className="btn btn-primary"
                onClick={() => setShowCreateAdminModal(true)}
              >
                <Plus size={18} />
                Create Super Admin
              </button>
            </div>

            <div className="settings-section">
              <div className="setting-item">
                <h3>Super Admin Management</h3>
                <p>Create additional super admin accounts with full system access</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {showCreateOrgModal && (
        <div className="modal-overlay" onClick={() => setShowCreateOrgModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Create Organization</h2>
              <button
                className="btn-close"
                onClick={() => setShowCreateOrgModal(false)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateOrganization} className="form">
              <div className="form-group">
                <label>Organization Name *</label>
                <input
                  type="text"
                  required
                  value={newOrgData.name}
                  onChange={(e) =>
                    setNewOrgData({ ...newOrgData, name: e.target.value })
                  }
                  placeholder="Enter organization name"
                />
              </div>
              <div className="form-group">
                <label>Email</label>
                <input
                  type="email"
                  value={newOrgData.email}
                  onChange={(e) =>
                    setNewOrgData({ ...newOrgData, email: e.target.value })
                  }
                  placeholder="Enter organization email"
                />
              </div>
              <div className="form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  value={newOrgData.fullName}
                  onChange={(e) =>
                    setNewOrgData({ ...newOrgData, fullName: e.target.value })
                  }
                  placeholder="Enter admin full name"
                />
              </div>
              <div className="form-group">
                <label>Phone</label>
                <input
                  type="tel"
                  value={newOrgData.phone}
                  onChange={(e) =>
                    setNewOrgData({ ...newOrgData, phone: e.target.value })
                  }
                  placeholder="Enter phone number"
                />
              </div>
              <div className="form-group">
                <label>Address</label>
                <input
                  type="text"
                  value={newOrgData.address}
                  onChange={(e) =>
                    setNewOrgData({ ...newOrgData, address: e.target.value })
                  }
                  placeholder="Enter address"
                />
              </div>
              <div className="form-group">
                <label>Password *</label>
                <input
                  type="password"
                  required
                  value={newOrgData.password}
                  onChange={(e) =>
                    setNewOrgData({ ...newOrgData, password: e.target.value })
                  }
                  placeholder="Enter admin password"
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>City</label>
                  <input
                    type="text"
                    value={newOrgData.city}
                    onChange={(e) =>
                      setNewOrgData({ ...newOrgData, city: e.target.value })
                    }
                    placeholder="Enter city"
                  />
                </div>
                <div className="form-group">
                  <label>Country</label>
                  <input
                    type="text"
                    value={newOrgData.country}
                    onChange={(e) =>
                      setNewOrgData({ ...newOrgData, country: e.target.value })
                    }
                    placeholder="Enter country"
                  />
                </div>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowCreateOrgModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Creating...' : 'Create Organization'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCreateAdminModal && (
        <div className="modal-overlay" onClick={() => setShowCreateAdminModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Create Super Admin</h2>
              <button
                className="btn-close"
                onClick={() => setShowCreateAdminModal(false)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateAdmin} className="form">
              <div className="form-group">
                <label>Email *</label>
                <input
                  type="email"
                  required
                  value={newAdminData.email}
                  onChange={(e) =>
                    setNewAdminData({ ...newAdminData, email: e.target.value })
                  }
                  placeholder="Enter email address"
                />
              </div>
              <div className="form-group">
                <label>Full Name *</label>
                <input
                  type="text"
                  required
                  value={newAdminData.name}
                  onChange={(e) =>
                    setNewAdminData({ ...newAdminData, name: e.target.value })
                  }
                  placeholder="Enter full name"
                />
              </div>
              <div className="form-group">
                <label>Password (min 8 characters) *</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newAdminData.password}
                  onChange={(e) =>
                    setNewAdminData({ ...newAdminData, password: e.target.value })
                  }
                  placeholder="Enter password"
                />
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowCreateAdminModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Creating...' : 'Create Super Admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
