import React, { useState } from 'react';
import { RefreshCw, Trash2, CheckCircle, AlertCircle } from 'lucide-react';
import './Integrations.css';

interface EmailAccount {
  id: string;
  provider: 'gmail' | 'outlook' | 'imap';
  email: string;
  connected: boolean;
  connectedDate?: string;
  lastSync?: string;
  syncCount?: number;
  lastError?: string;
}

export const IntegrationsPage: React.FC = () => {
  const [integrations, setIntegrations] = useState<EmailAccount[]>([
    {
      id: 'gmail-1',
      provider: 'gmail',
      email: 'user@gmail.com',
      connected: true,
      connectedDate: '2025-12-01',
      lastSync: '2 minutes ago',
      syncCount: 10,
    },
    {
      id: 'outlook-1',
      provider: 'outlook',
      email: 'user@outlook.com',
      connected: false,
    },
  ]);

  const [imapSetup, setImapSetup] = useState({
    server: '',
    port: '993',
    username: '',
    password: '',
  });

  const handleConnect = (provider: 'gmail' | 'outlook') => {
    // Simulate OAuth flow
    console.log(`Connecting to ${provider}...`);
    const newIntegration = {
      id: `${provider}-${Date.now()}`,
      provider,
      email: `user@${provider}.com`,
      connected: true,
      connectedDate: new Date().toISOString().split('T')[0],
      lastSync: 'Just now',
      syncCount: 0,
    };
    setIntegrations([...integrations, newIntegration]);
  };

  const handleDisconnect = (id: string) => {
    setIntegrations(integrations.filter(i => i.id !== id));
  };

  return (
    <div className="integrations">
      <div className="page-header">
        <h1>Email Integrations</h1>
        <p>Connect your email accounts for automatic scanning</p>
      </div>

      <div className="integrations-grid">
        {/* Gmail */}
        <div className="integration-card">
          <div className="card-header">
            <div className="provider-icon gmail">G</div>
            <div className="provider-info">
              <h3>Gmail</h3>
              <p>Google Workspace Email</p>
            </div>
          </div>

          <div className="card-content">
            {integrations.find(i => i.provider === 'gmail' && i.connected) ? (
              <>
                <div className="status-badge connected">
                  <CheckCircle size={16} />
                  Connected
                </div>
                {integrations.map(i => i.provider === 'gmail' && i.connected && (
                  <div key={i.id} className="connection-info">
                    <div className="info-item">
                      <span className="label">Email:</span>
                      <span className="value">{i.email}</span>
                    </div>
                    <div className="info-item">
                      <span className="label">Connected:</span>
                      <span className="value">{i.connectedDate}</span>
                    </div>
                    <div className="info-item">
                      <span className="label">Last Sync:</span>
                      <span className="value">{i.lastSync}</span>
                    </div>
                    <div className="info-item">
                      <span className="label">Emails Synced:</span>
                      <span className="value">{i.syncCount}</span>
                    </div>
                  </div>
                ))}
              </>
            ) : (
              <div className="status-badge disconnected">
                <AlertCircle size={16} />
                Not Connected
              </div>
            )}
          </div>

          <div className="card-actions">
            {integrations.find(i => i.provider === 'gmail' && i.connected) ? (
              <>
                <button className="btn btn-sm btn-secondary" onClick={() => console.log('Refresh')}>
                  <RefreshCw size={16} />
                  Sync Now
                </button>
                <button 
                  className="btn btn-sm btn-danger"
                  onClick={() => handleDisconnect('gmail-1')}
                >
                  <Trash2 size={16} />
                  Disconnect
                </button>
              </>
            ) : (
              <button className="btn btn-sm btn-primary" onClick={() => handleConnect('gmail')}>
                <CheckCircle size={16} />
                Connect Gmail
              </button>
            )}
          </div>
        </div>

        {/* Outlook */}
        <div className="integration-card">
          <div className="card-header">
            <div className="provider-icon outlook">📧</div>
            <div className="provider-info">
              <h3>Outlook</h3>
              <p>Microsoft 365 Email</p>
            </div>
          </div>

          <div className="card-content">
            <div className="status-badge disconnected">
              <AlertCircle size={16} />
              Not Connected
            </div>
          </div>

          <div className="card-actions">
            <button className="btn btn-sm btn-primary" onClick={() => handleConnect('outlook')}>
              <CheckCircle size={16} />
              Connect Outlook
            </button>
          </div>
        </div>

        {/* IMAP */}
        <div className="integration-card full-width">
          <div className="card-header">
            <div className="provider-icon imap">⚙️</div>
            <div className="provider-info">
              <h3>Manual IMAP Setup</h3>
              <p>Connect any email provider</p>
            </div>
          </div>

          <div className="imap-form">
            <div className="form-row">
              <div className="form-group">
                <label>IMAP Server</label>
                <input
                  type="text"
                  placeholder="mail.example.com"
                  value={imapSetup.server}
                  onChange={(e) => setImapSetup({ ...imapSetup, server: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Port</label>
                <input
                  type="number"
                  value={imapSetup.port}
                  onChange={(e) => setImapSetup({ ...imapSetup, port: e.target.value })}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group full">
                <label>Username</label>
                <input
                  type="text"
                  placeholder="your@email.com"
                  value={imapSetup.username}
                  onChange={(e) => setImapSetup({ ...imapSetup, username: e.target.value })}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group full">
                <label>Password</label>
                <input
                  type="password"
                  placeholder="Enter password"
                  value={imapSetup.password}
                  onChange={(e) => setImapSetup({ ...imapSetup, password: e.target.value })}
                />
              </div>
            </div>

            <div className="form-actions">
              <button className="btn btn-secondary">Test Connection</button>
              <button className="btn btn-primary">Connect</button>
            </div>
          </div>
        </div>
      </div>

      {/* Connected Accounts */}
      {integrations.filter(i => i.connected).length > 0 && (
        <div className="card">
          <h3>📊 Connection Summary</h3>
          <div className="summary-stats">
            <div className="stat">
              <div className="stat-label">Total Connected</div>
              <div className="stat-value">{integrations.filter(i => i.connected).length}</div>
            </div>
            <div className="stat">
              <div className="stat-label">Total Emails Synced</div>
              <div className="stat-value">
                {integrations.filter(i => i.connected).reduce((sum, i) => sum + (i.syncCount || 0), 0)}
              </div>
            </div>
            <div className="stat">
              <div className="stat-label">Auto-sync Enabled</div>
              <div className="stat-value">Yes</div>
            </div>
            <div className="stat">
              <div className="stat-label">Sync Interval</div>
              <div className="stat-value">Every 1 min</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
