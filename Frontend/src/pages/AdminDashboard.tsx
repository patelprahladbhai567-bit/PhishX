import React, { useState, useEffect } from 'react';
import { Users, Edit2, Trash2 } from 'lucide-react';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import './AdminDashboard.css';

interface SystemUser {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'SECURITY_ANALYST' | 'USER';
  status: 'ACTIVE' | 'INACTIVE';
  joinDate: string;
  lastLogin?: string;
}

export const AdminDashboardPage: React.FC = () => {
  const { user } = useAuthStore();
  const [orgName, setOrgName] = useState<string>('Organization');
  const [orgLogo, setOrgLogo] = useState<string | null>(null);
  const [users, setUsers] = useState<SystemUser[]>([
    {
      id: 'user-001',
      name: 'John Doe',
      email: 'john.doe@company.com',
      role: 'ADMIN',
      status: 'ACTIVE',
      joinDate: '2025-01-15',
      lastLogin: '2 minutes ago',
    },
    {
      id: 'user-002',
      name: 'Jane Smith',
      email: 'jane.smith@company.com',
      role: 'SECURITY_ANALYST',
      status: 'ACTIVE',
      joinDate: '2025-02-20',
      lastLogin: '1 hour ago',
    },
    {
      id: 'user-003',
      name: 'Bob Johnson',
      email: 'bob.johnson@company.com',
      role: 'USER',
      status: 'ACTIVE',
      joinDate: '2025-03-10',
      lastLogin: '5 hours ago',
    },
    {
      id: 'user-004',
      name: 'Alice Wilson',
      email: 'alice.wilson@company.com',
      role: 'USER',
      status: 'INACTIVE',
      joinDate: '2025-04-01',
      lastLogin: '7 days ago',
    },
  ]);

  const [showAddUser, setShowAddUser] = useState(false);
  // Load organization name and logo whenever orgId changes
  useEffect(() => {
    const loadOrgData = async () => {
      if (user?.orgId) {
        // Try to load logo from localStorage first (fastest) - ONLY org-specific key
        const cachedLogo = localStorage.getItem(`org_${user.orgId}_logo`);
        if (cachedLogo) {
          setOrgLogo(cachedLogo);
        }

        // Then fetch from API to get the latest version
        try {
          const response = await api.getOrgSettings(user.orgId);
          if (response.data?.data?.logo) {
            setOrgLogo(response.data.data.logo);
            // Update localStorage with API version - ONLY org-specific key
            localStorage.setItem(`org_${user.orgId}_logo`, response.data.data.logo);
          }
        } catch (err: any) {
          console.log('Could not load org logo from API:', err.message);
        }
      }
    };

    loadOrgData();

    // Listen for logo updates from OrganizationSettings page
    const handleOrgSettingsSaved = (event: any) => {
      console.log('📢 Organization settings updated:', event.detail);
      if (event.detail.logo) {
        setOrgLogo(event.detail.logo);
      }
      if (event.detail.name) {
        setOrgName(event.detail.name);
      }
    };

    window.addEventListener('orgSettingsSaved', handleOrgSettingsSaved);
    return () => {
      window.removeEventListener('orgSettingsSaved', handleOrgSettingsSaved);
    };
  }, [user?.orgId]);

  const [newUser, setNewUser] = useState({ name: '', email: '', role: 'USER' as any });

  const systemStats = {
    totalUsers: users.length,
    activeUsers: users.filter(u => u.status === 'ACTIVE').length,
    admins: users.filter(u => u.role === 'ADMIN').length,
    uptime: '99.8%',
    recentIncidents: 3,
  };

  const handleAddUser = () => {
    if (newUser.name && newUser.email) {
      setUsers([
        ...users,
        {
          id: `user-${Date.now()}`,
          ...newUser,
          status: 'ACTIVE',
          joinDate: new Date().toISOString().split('T')[0],
        },
      ]);
      setNewUser({ name: '', email: '', role: 'USER' });
      setShowAddUser(false);
    }
  };

  const handleDeleteUser = (id: string) => {
    setUsers(users.filter(u => u.id !== id));
  };

  const getRoleColor = (role: SystemUser['role']): string => {
    const colors: Record<SystemUser['role'], string> = {
      ADMIN: '#00ff00',
      SECURITY_ANALYST: '#00d4ff',
      USER: '#888888',
    };
    return colors[role];
  };

  return (
    <div className="admin-dashboard">
      <div className="page-header">
        <div className="org-header">
          <div className="org-logo">
            {orgLogo ? (
              <img src={orgLogo} alt={orgName} />
            ) : (
              orgName.charAt(0).toUpperCase()
            )}
          </div>
          <div className="org-info">
            <h1>{orgName}</h1>
            <p>Organization Admin Dashboard</p>
          </div>
        </div>
      </div>

      {/* System Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">👥</div>
          <div className="stat-info">
            <div className="stat-label">Total Users</div>
            <div className="stat-value">{systemStats.totalUsers}</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">✅</div>
          <div className="stat-info">
            <div className="stat-label">Active Users</div>
            <div className="stat-value">{systemStats.activeUsers}</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🛡️</div>
          <div className="stat-info">
            <div className="stat-label">Admins</div>
            <div className="stat-value">{systemStats.admins}</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">⚡</div>
          <div className="stat-info">
            <div className="stat-label">Uptime</div>
            <div className="stat-value">{systemStats.uptime}</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">⚠️</div>
          <div className="stat-info">
            <div className="stat-label">Recent Incidents</div>
            <div className="stat-value">{systemStats.recentIncidents}</div>
          </div>
        </div>
      </div>

      {/* User Management */}
      <div className="card">
        <div className="card-header">
          <h3>User Management</h3>
          <button className="btn btn-primary" onClick={() => setShowAddUser(!showAddUser)}>
            <Users size={16} />
            Add User
          </button>
        </div>

        {showAddUser && (
          <div className="add-user-form">
            <div className="form-row">
              <div className="form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  value={newUser.name}
                  onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                  placeholder="Enter full name"
                />
              </div>
              <div className="form-group">
                <label>Email</label>
                <input
                  type="email"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  placeholder="Enter email"
                />
              </div>
              <div className="form-group">
                <label>Role</label>
                <select
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                >
                  <option value="USER">User</option>
                  <option value="SECURITY_ANALYST">Security Analyst</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </div>
              <div className="form-actions">
                <button className="btn btn-secondary" onClick={() => setShowAddUser(false)}>
                  Cancel
                </button>
                <button className="btn btn-primary" onClick={handleAddUser}>
                  Add User
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="users-table">
          <div className="table-header">
            <div className="col-name">Name</div>
            <div className="col-email">Email</div>
            <div className="col-role">Role</div>
            <div className="col-status">Status</div>
            <div className="col-joined">Joined</div>
            <div className="col-actions">Actions</div>
          </div>

          {users.map(user => (
            <div key={user.id} className="table-row">
              <div className="col-name">
                <strong>{user.name}</strong>
              </div>
              <div className="col-email">{user.email}</div>
              <div className="col-role">
                <span
                  className="badge"
                  style={{
                    backgroundColor: `${getRoleColor(user.role)}20`,
                    color: getRoleColor(user.role),
                    borderColor: getRoleColor(user.role),
                  }}
                >
                  {user.role}
                </span>
              </div>
              <div className="col-status">
                <span className={`status-badge ${user.status.toLowerCase()}`}>
                  {user.status}
                </span>
              </div>
              <div className="col-joined">{user.joinDate}</div>
              <div className="col-actions">
                <button className="btn-icon" title="Edit user">
                  <Edit2 size={16} />
                </button>
                <button
                  className="btn-icon btn-danger"
                  title="Delete user"
                  onClick={() => handleDeleteUser(user.id)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* System Health */}
      <div className="card">
        <h3>System Health</h3>
        <div className="health-grid">
          <div className="health-item">
            <div className="health-status healthy">●</div>
            <div className="health-info">
              <strong>API Server</strong>
              <p>Operational</p>
            </div>
          </div>
          <div className="health-item">
            <div className="health-status healthy">●</div>
            <div className="health-info">
              <strong>Database</strong>
              <p>Operational</p>
            </div>
          </div>
          <div className="health-item">
            <div className="health-status warning">●</div>
            <div className="health-info">
              <strong>Email Service</strong>
              <p>Degraded (95% uptime)</p>
            </div>
          </div>
          <div className="health-item">
            <div className="health-status healthy">●</div>
            <div className="health-info">
              <strong>Cache</strong>
              <p>Operational</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
