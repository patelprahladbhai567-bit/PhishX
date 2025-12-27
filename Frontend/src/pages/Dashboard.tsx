import React, { useState } from 'react';
import { Users, Mail, Shield, Zap, FileText, Settings } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import './Dashboard.css';

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');

  const handleNavigate = (path: string) => {
    navigate(path);
  };

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1>🛡️ Organization Admin Dashboard</h1>
        <p>Email Security & Threat Management</p>
      </div>

      {/* Tab Navigation - Overview Only */}
      <div className="admin-tabs">
        <button 
          className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          Overview
        </button>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="tab-content">
          <div className="welcome-section">
            <div className="welcome-card org">
              <Shield size={48} className="welcome-icon" />
              <h2>Welcome to Organization Admin</h2>
              <p>Manage your organization's email security and employees</p>
            </div>

            <div className="quick-stats">
              <button className="info-card" onClick={() => handleNavigate('/scans/history')}>
                <Mail size={32} />
                <h3>Email Scanning</h3>
                <p>Submit and analyze suspicious emails</p>
              </button>
              <button className="info-card" onClick={() => handleNavigate('/team-management')}>
                <Users size={32} />
                <h3>Team Members</h3>
                <p>Manage employees and access</p>
              </button>
              <button className="info-card" onClick={() => handleNavigate('/custom-rules')}>
                <Shield size={32} />
                <h3>Security Rules</h3>
                <p>Create custom detection rules</p>
              </button>
              <button className="info-card" onClick={() => handleNavigate('/analytics')}>
                <Zap size={32} />
                <h3>Alerts & Reports</h3>
                <p>View threats and incidents</p>
              </button>
              <button className="info-card" onClick={() => handleNavigate('/org-admin/settings')}>
                <Settings size={32} />
                <h3>Settings</h3>
                <p>Manage organization settings</p>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Team Management Tab */}
      {activeTab === 'team' && (
        <div className="tab-content">
          <div className="management-section">
            <h2>Team Management</h2>
            <div className="management-grid">
              <button className="management-card" onClick={() => handleNavigate('/admin/users')}>
                <Users size={40} />
                <h3>Manage Employees</h3>
                <p>Add, remove, and manage team members</p>
                <span className="arrow">→</span>
              </button>

              <button className="management-card" onClick={() => handleNavigate('/scans/history')}>
                <Mail size={40} />
                <h3>Scan History</h3>
                <p>View all submitted emails and scans</p>
                <span className="arrow">→</span>
              </button>

              <button className="management-card" onClick={() => handleNavigate('/tickets')}>
                <FileText size={40} />
                <h3>Security Tickets</h3>
                <p>Manage incidents and tickets</p>
                <span className="arrow">→</span>
              </button>

              <button className="management-card" onClick={() => handleNavigate('/audit-logs')}>
                <FileText size={40} />
                <h3>Activity Logs</h3>
                <p>View organization activity history</p>
                <span className="arrow">→</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Security Tab */}
      {activeTab === 'security' && (
        <div className="tab-content">
          <div className="settings-section">
            <h2>Security Configuration</h2>
            <div className="settings-grid">
              <div className="settings-card">
                <h3>Custom Security Rules</h3>
                <p>Define organization-specific detection rules</p>
                <button className="settings-btn" onClick={() => handleNavigate('/rules')}>
                  Manage Rules
                </button>
              </div>

              <div className="settings-card">
                <h3>Email Scanning</h3>
                <p>Submit emails for threat analysis</p>
                <button className="settings-btn" onClick={() => handleNavigate('/scan/submit')}>
                  Submit Email
                </button>
              </div>

              <div className="settings-card">
                <h3>Threat Alerts</h3>
                <p>View and manage security alerts</p>
                <button className="settings-btn" onClick={() => handleNavigate('/alerts')}>
                  View Alerts
                </button>
              </div>

              <div className="settings-card">
                <h3>Integrations</h3>
                <p>Connect email providers and tools</p>
                <button className="settings-btn" onClick={() => handleNavigate('/integrations')}>
                  Configure
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
