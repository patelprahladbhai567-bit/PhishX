import React, { useState } from 'react';
import { User, Building2, Shield, Bell, Lock, LogOut, ChevronRight, Upload, Save } from 'lucide-react';
import './Settings.css';

type SettingsTab = 'profile' | 'organization' | 'security' | 'notifications' | 'preferences';

export const SettingsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');

  return (
    <div className="settings-page">
      <div className="page-header">
        <h1>Settings</h1>
        <p>Manage your account and preferences</p>
      </div>

      <div className="settings-container">
        <div className="settings-sidebar">
          <nav className="settings-nav">
            <button
              className={`nav-item ${activeTab === 'profile' ? 'active' : ''}`}
              onClick={() => setActiveTab('profile')}
            >
              <User size={20} />
              <span>Profile</span>
              <ChevronRight size={16} />
            </button>
            <button
              className={`nav-item ${activeTab === 'organization' ? 'active' : ''}`}
              onClick={() => setActiveTab('organization')}
            >
              <Building2 size={20} />
              <span>Organization</span>
              <ChevronRight size={16} />
            </button>
            <button
              className={`nav-item ${activeTab === 'security' ? 'active' : ''}`}
              onClick={() => setActiveTab('security')}
            >
              <Shield size={20} />
              <span>Security</span>
              <ChevronRight size={16} />
            </button>
            <button
              className={`nav-item ${activeTab === 'notifications' ? 'active' : ''}`}
              onClick={() => setActiveTab('notifications')}
            >
              <Bell size={20} />
              <span>Notifications</span>
              <ChevronRight size={16} />
            </button>
          </nav>

          <button className="btn btn-danger logout-btn">
            <LogOut size={18} />
            Logout
          </button>
        </div>

        <div className="settings-content">
          {activeTab === 'profile' && <ProfileSettings />}
          {activeTab === 'organization' && <OrganizationSettings />}
          {activeTab === 'security' && <SecuritySettings />}
          {activeTab === 'notifications' && <NotificationSettings />}
        </div>
      </div>
    </div>
  );
};

const ProfileSettings: React.FC = () => {
  const [profile, setProfile] = useState({
    fullName: 'John Doe',
    email: 'john.doe@company.com',
    phone: '+1 (555) 123-4567',
    timezone: 'America/New_York',
    department: 'Security',
    jobTitle: 'Security Analyst',
    avatar: 'JD',
  });

  return (
    <div className="settings-section">
      <h2>Profile Settings</h2>

      <div className="profile-avatar-section">
        <div className="avatar-large">{profile.avatar}</div>
        <button className="btn btn-secondary">
          <Upload size={16} />
          Change Avatar
        </button>
      </div>

      <div className="form-group">
        <label>Full Name</label>
        <input
          type="text"
          value={profile.fullName}
          onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
        />
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Email Address</label>
          <input type="email" value={profile.email} disabled />
          <small>Contact support to change email</small>
        </div>
        <div className="form-group">
          <label>Phone Number</label>
          <input
            type="tel"
            value={profile.phone}
            onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Department</label>
          <input
            type="text"
            value={profile.department}
            onChange={(e) => setProfile({ ...profile, department: e.target.value })}
          />
        </div>
        <div className="form-group">
          <label>Job Title</label>
          <input
            type="text"
            value={profile.jobTitle}
            onChange={(e) => setProfile({ ...profile, jobTitle: e.target.value })}
          />
        </div>
      </div>

      <div className="form-group">
        <label>Timezone</label>
        <select value={profile.timezone} onChange={(e) => setProfile({ ...profile, timezone: e.target.value })}>
          <option value="America/New_York">Eastern Time (ET)</option>
          <option value="America/Chicago">Central Time (CT)</option>
          <option value="America/Denver">Mountain Time (MT)</option>
          <option value="America/Los_Angeles">Pacific Time (PT)</option>
          <option value="Europe/London">London (GMT)</option>
          <option value="Europe/Paris">Paris (CET)</option>
          <option value="Asia/Tokyo">Tokyo (JST)</option>
        </select>
      </div>

      <div className="form-actions">
        <button className="btn btn-primary">
          <Save size={16} />
          Save Changes
        </button>
      </div>
    </div>
  );
};

const OrganizationSettings: React.FC = () => {
  const [org, setOrg] = useState({
    orgName: 'Acme Corporation',
    industry: 'Finance',
    size: '500-1000',
    website: 'https://acmecorp.com',
    licenseKey: 'LIC-XXXX-XXXX-XXXX-XXXX',
    billingEmail: 'billing@acmecorp.com',
  });

  return (
    <div className="settings-section">
      <h2>Organization Settings</h2>

      <div className="org-header">
        <div className="org-logo">AC</div>
        <div className="org-info">
          <h3>{org.orgName}</h3>
          <p>License Active</p>
        </div>
      </div>

      <div className="form-group">
        <label>Organization Name</label>
        <input
          type="text"
          value={org.orgName}
          onChange={(e) => setOrg({ ...org, orgName: e.target.value })}
        />
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>Industry</label>
          <select value={org.industry} onChange={(e) => setOrg({ ...org, industry: e.target.value })}>
            <option value="Finance">Finance</option>
            <option value="Healthcare">Healthcare</option>
            <option value="Technology">Technology</option>
            <option value="Retail">Retail</option>
            <option value="Manufacturing">Manufacturing</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <div className="form-group">
          <label>Organization Size</label>
          <select value={org.size} onChange={(e) => setOrg({ ...org, size: e.target.value })}>
            <option value="1-50">1-50 employees</option>
            <option value="51-100">51-100 employees</option>
            <option value="101-500">101-500 employees</option>
            <option value="500-1000">500-1000 employees</option>
            <option value="1000+">1000+ employees</option>
          </select>
        </div>
      </div>

      <div className="form-group">
        <label>Website</label>
        <input
          type="url"
          value={org.website}
          onChange={(e) => setOrg({ ...org, website: e.target.value })}
        />
      </div>

      <div className="form-group">
        <label>License Key</label>
        <input type="text" value={org.licenseKey} disabled />
      </div>

      <div className="form-group">
        <label>Billing Email</label>
        <input
          type="email"
          value={org.billingEmail}
          onChange={(e) => setOrg({ ...org, billingEmail: e.target.value })}
        />
      </div>

      <div className="form-actions">
        <button className="btn btn-primary">
          <Save size={16} />
          Save Organization
        </button>
      </div>

      <div className="danger-zone">
        <h3>⚠️ Danger Zone</h3>
        <button className="btn btn-danger">Delete Organization</button>
      </div>
    </div>
  );
};

const SecuritySettings: React.FC = () => {
  const [twoFa, setTwoFa] = useState(false);

  return (
    <div className="settings-section">
      <h2>Security Settings</h2>

      <div className="security-card">
        <h3>Change Password</h3>
        <div className="form-group">
          <label>Current Password</label>
          <input type="password" placeholder="Enter current password" />
        </div>
        <div className="form-group">
          <label>New Password</label>
          <input type="password" placeholder="Enter new password" />
        </div>
        <div className="form-group">
          <label>Confirm Password</label>
          <input type="password" placeholder="Confirm new password" />
        </div>
        <button className="btn btn-primary">
          <Lock size={16} />
          Update Password
        </button>
      </div>

      <div className="security-card">
        <div className="card-header">
          <div>
            <h3>Two-Factor Authentication</h3>
            <p>Add an extra layer of security to your account</p>
          </div>
          <label className="toggle-switch">
            <input type="checkbox" checked={twoFa} onChange={(e) => setTwoFa(e.target.checked)} />
            <span></span>
          </label>
        </div>
        <p className={twoFa ? 'enabled' : 'disabled'}>
          {twoFa ? '✓ 2FA is enabled' : '⚠ 2FA is disabled'}
        </p>
      </div>

      <div className="security-card">
        <h3>Active Sessions</h3>
        <div className="session-item">
          <div className="session-info">
            <span className="device">Chrome on Windows</span>
            <span className="time">Last active: 2 minutes ago</span>
          </div>
          <span className="badge current">Current</span>
        </div>
        <div className="session-item">
          <div className="session-info">
            <span className="device">Safari on macOS</span>
            <span className="time">Last active: 1 hour ago</span>
          </div>
          <button className="btn-text">Logout</button>
        </div>
      </div>
    </div>
  );
};

const NotificationSettings: React.FC = () => {
  const [notifications, setNotifications] = useState({
    criticalAlerts: true,
    highRiskScans: true,
    weeklyDigest: true,
    systemUpdates: false,
    emailNotifications: true,
    pushNotifications: true,
  });

  const [pushoverKey, setPushoverKey] = useState('');
  const [pushoverLoading, setPushoverLoading] = useState(false);
  const [pushoverMessage, setPushoverMessage] = useState('');
  const [pushoverError, setPushoverError] = useState('');

  const handlePushoverSave = async () => {
    if (!pushoverKey.trim()) {
      setPushoverError('Pushover user key cannot be empty');
      return;
    }

    setPushoverLoading(true);
    setPushoverError('');
    setPushoverMessage('');

    try {
      const authToken = localStorage.getItem('authToken');
      const response = await fetch(
        import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/auth/pushover-key` : 'http://localhost:8000/auth/pushover-key',
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authToken}`,
          },
          body: JSON.stringify({ pushoverUserKey: pushoverKey }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to update Pushover key');
      }

      await response.json();
      setPushoverMessage('✅ Pushover key saved successfully!');
      setPushoverKey('');
      setTimeout(() => setPushoverMessage(''), 3000);
    } catch (error: any) {
      setPushoverError(error.message || 'Failed to save Pushover key');
    } finally {
      setPushoverLoading(false);
    }
  };

  return (
    <div className="settings-section">
      <h2>Notification Settings</h2>

      <div className="notification-category">
        <h3>Security Alerts</h3>
        <div className="toggle-item">
          <div>
            <strong>Critical Alerts</strong>
            <p>Immediate notification for critical threats</p>
          </div>
          <label className="toggle-switch">
            <input
              type="checkbox"
              checked={notifications.criticalAlerts}
              onChange={(e) => setNotifications({ ...notifications, criticalAlerts: e.target.checked })}
            />
            <span></span>
          </label>
        </div>

        <div className="toggle-item">
          <div>
            <strong>High Risk Scans</strong>
            <p>Notifications for high-risk email scans</p>
          </div>
          <label className="toggle-switch">
            <input
              type="checkbox"
              checked={notifications.highRiskScans}
              onChange={(e) => setNotifications({ ...notifications, highRiskScans: e.target.checked })}
            />
            <span></span>
          </label>
        </div>
      </div>

      <div className="notification-category">
        <h3>Digest & Updates</h3>
        <div className="toggle-item">
          <div>
            <strong>Weekly Digest</strong>
            <p>Summary of threats and activity each week</p>
          </div>
          <label className="toggle-switch">
            <input
              type="checkbox"
              checked={notifications.weeklyDigest}
              onChange={(e) => setNotifications({ ...notifications, weeklyDigest: e.target.checked })}
            />
            <span></span>
          </label>
        </div>

        <div className="toggle-item">
          <div>
            <strong>System Updates</strong>
            <p>Notifications about system updates and maintenance</p>
          </div>
          <label className="toggle-switch">
            <input
              type="checkbox"
              checked={notifications.systemUpdates}
              onChange={(e) => setNotifications({ ...notifications, systemUpdates: e.target.checked })}
            />
            <span></span>
          </label>
        </div>
      </div>

      <div className="notification-category">
        <h3>Notification Channels</h3>
        <div className="toggle-item">
          <div>
            <strong>Email Notifications</strong>
            <p>Receive alerts via email</p>
          </div>
          <label className="toggle-switch">
            <input
              type="checkbox"
              checked={notifications.emailNotifications}
              onChange={(e) => setNotifications({ ...notifications, emailNotifications: e.target.checked })}
            />
            <span></span>
          </label>
        </div>

        <div className="toggle-item">
          <div>
            <strong>Push Notifications</strong>
            <p>In-app push notifications</p>
          </div>
          <label className="toggle-switch">
            <input
              type="checkbox"
              checked={notifications.pushNotifications}
              onChange={(e) => setNotifications({ ...notifications, pushNotifications: e.target.checked })}
            />
            <span></span>
          </label>
        </div>
      </div>

      <div className="notification-category">
        <h3>🚨 Push Notifications (Pushover)</h3>
        <p style={{ fontSize: '12px', color: '#666', marginBottom: '15px' }}>
          Configure Pushover for push notifications about critical security threats. Get your key at{' '}
          <a href="https://pushover.net" target="_blank" rel="noopener noreferrer">
            pushover.net
          </a>
        </p>

        {pushoverMessage && (
          <div style={{ padding: '12px', background: '#d4edda', color: '#155724', borderRadius: '4px', marginBottom: '15px', fontSize: '14px' }}>
            {pushoverMessage}
          </div>
        )}

        {pushoverError && (
          <div style={{ padding: '12px', background: '#f8d7da', color: '#721c24', borderRadius: '4px', marginBottom: '15px', fontSize: '14px' }}>
            {pushoverError}
          </div>
        )}

        <div className="form-group" style={{ marginBottom: '15px' }}>
          <label>Pushover User Key</label>
          <input
            type="text"
            placeholder="Enter your Pushover user key"
            value={pushoverKey}
            onChange={(e) => {
              setPushoverKey(e.target.value);
              setPushoverError('');
              setPushoverMessage('');
            }}
            style={{
              width: '100%',
              padding: '10px 12px',
              border: '1px solid #ddd',
              borderRadius: '4px',
              fontFamily: 'monospace',
              fontSize: '13px',
            }}
          />
          <small style={{ display: 'block', marginTop: '8px', color: '#666' }}>
            Your Pushover user key is the string shown on your pushover.net account page
          </small>
        </div>

        <button
          className="btn btn-secondary"
          onClick={handlePushoverSave}
          disabled={pushoverLoading || !pushoverKey.trim()}
          style={{
            opacity: !pushoverKey.trim() ? 0.6 : 1,
            cursor: !pushoverKey.trim() ? 'not-allowed' : 'pointer',
          }}
        >
          {pushoverLoading ? '⏳ Saving...' : '💾 Save Pushover Key'}
        </button>
      </div>

      <div className="form-actions">
        <button className="btn btn-primary">
          <Save size={16} />
          Save Preferences
        </button>
      </div>
    </div>
  );
};
