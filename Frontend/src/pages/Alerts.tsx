import React, { useState } from 'react';
import { Bell, Plus, Edit2, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';
import './Alerts.css';

interface AlertConfig {
  id: string;
  name: string;
  trigger: 'CRITICAL_THREAT' | 'HIGH_RISK' | 'PHISHING' | 'MALWARE' | 'MULTIPLE_THREATS';
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  notifyVia: ('EMAIL' | 'PUSH' | 'SMS' | 'WEBHOOK')[];
  recipients: string[];
  enabled: boolean;
  createdDate: string;
  lastTriggered?: string;
  triggerCount?: number;
}

export const AlertsPage: React.FC = () => {
  const [alerts, setAlerts] = useState<AlertConfig[]>([
    {
      id: 'alert-001',
      name: 'Critical Phishing Detected',
      trigger: 'CRITICAL_THREAT',
      riskLevel: 'CRITICAL',
      notifyVia: ['EMAIL', 'PUSH'],
      recipients: ['security-team@company.com'],
      enabled: true,
      createdDate: '2025-12-01',
      lastTriggered: '2 hours ago',
      triggerCount: 8,
    },
    {
      id: 'alert-002',
      name: 'Malware Alert',
      trigger: 'MALWARE',
      riskLevel: 'CRITICAL',
      notifyVia: ['EMAIL', 'PUSH', 'SMS'],
      recipients: ['admin@company.com', 'security@company.com'],
      enabled: true,
      createdDate: '2025-11-20',
      lastTriggered: '1 day ago',
      triggerCount: 3,
    },
    {
      id: 'alert-003',
      name: 'High Risk Email',
      trigger: 'HIGH_RISK',
      riskLevel: 'HIGH',
      notifyVia: ['EMAIL'],
      recipients: ['security-team@company.com'],
      enabled: true,
      createdDate: '2025-10-15',
      lastTriggered: '5 hours ago',
      triggerCount: 24,
    },
  ]);

  const [view, setView] = useState<'list' | 'create' | 'edit'>('list');
  const [editingAlert, setEditingAlert] = useState<AlertConfig | null>(null);

  const handleToggle = (id: string) => {
    setAlerts(alerts.map(a => a.id === id ? { ...a, enabled: !a.enabled } : a));
  };

  const handleDelete = (id: string) => {
    setAlerts(alerts.filter(a => a.id !== id));
  };

  const handleEdit = (alert: AlertConfig) => {
    setEditingAlert(alert);
    setView('edit');
  };

  const alertStats = {
    total: alerts.length,
    enabled: alerts.filter(a => a.enabled).length,
    critical: alerts.filter(a => a.riskLevel === 'CRITICAL').length,
    totalTriggers: alerts.reduce((sum, a) => sum + (a.triggerCount || 0), 0),
  };

  return (
    <div className="alerts-page">
      <div className="page-header">
        <h1>Alert Configuration</h1>
        <p>Configure and manage email alerts and notifications</p>
      </div>

      {view === 'list' && (
        <>
          {/* Stats */}
          <div className="alerts-stats">
            <div className="stat-item">
              <span className="label">Total Alerts</span>
              <span className="value">{alertStats.total}</span>
            </div>
            <div className="stat-item">
              <span className="label">Enabled</span>
              <span className="value">{alertStats.enabled}</span>
            </div>
            <div className="stat-item">
              <span className="label">Critical</span>
              <span className="value">{alertStats.critical}</span>
            </div>
            <div className="stat-item">
              <span className="label">Total Triggers</span>
              <span className="value">{alertStats.totalTriggers}</span>
            </div>
          </div>

          {/* Toolbar */}
          <div className="alerts-toolbar">
            <button className="btn btn-primary" onClick={() => setView('create')}>
              <Plus size={18} />
              Create Alert
            </button>
          </div>

          {/* Alerts List */}
          <div className="alerts-list">
            {alerts.length === 0 ? (
              <div className="empty-state">
                <Bell size={48} />
                <p>No alerts configured</p>
              </div>
            ) : (
              alerts.map(alert => (
                <div key={alert.id} className="alert-card">
                  <div className="alert-header">
                    <div className="alert-title-section">
                      <div className="alert-toggle">
                        {alert.enabled ? (
                          <ToggleRight
                            size={32}
                            color="var(--primary)"
                            onClick={() => handleToggle(alert.id)}
                            style={{ cursor: 'pointer' }}
                          />
                        ) : (
                          <ToggleLeft
                            size={32}
                            color="var(--gray-500)"
                            onClick={() => handleToggle(alert.id)}
                            style={{ cursor: 'pointer' }}
                          />
                        )}
                      </div>
                      <div>
                        <h3>{alert.name}</h3>
                        <p className="trigger-info">{alert.trigger.replace(/_/g, ' ')}</p>
                      </div>
                    </div>
                    <div className="alert-badges">
                      <span
                        className="badge risk-level"
                        style={{
                          backgroundColor:
                            alert.riskLevel === 'CRITICAL'
                              ? 'rgba(255, 0, 81, 0.2)'
                              : 'rgba(255, 107, 53, 0.2)',
                          color: alert.riskLevel === 'CRITICAL' ? '#ff0051' : '#ff6b35',
                          borderColor:
                            alert.riskLevel === 'CRITICAL' ? '#ff0051' : '#ff6b35',
                        }}
                      >
                        {alert.riskLevel}
                      </span>
                      <span
                        className={`badge status ${alert.enabled ? 'enabled' : 'disabled'}`}
                      >
                        {alert.enabled ? 'Enabled' : 'Disabled'}
                      </span>
                    </div>
                  </div>

                  <div className="alert-body">
                    <div className="info-grid">
                      <div className="info-item">
                        <span className="label">Notify Via:</span>
                        <div className="channels">
                          {alert.notifyVia.map(channel => (
                            <span key={channel} className="channel-badge">
                              {channel}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="info-item">
                        <span className="label">Recipients:</span>
                        <div className="recipients">
                          {alert.recipients.map((recipient, idx) => (
                            <span key={idx} className="recipient-tag">{recipient}</span>
                          ))}
                        </div>
                      </div>
                      <div className="info-item">
                        <span className="label">Created:</span>
                        <span className="value">{alert.createdDate}</span>
                      </div>
                      {alert.lastTriggered && (
                        <div className="info-item">
                          <span className="label">Last Triggered:</span>
                          <span className="value">{alert.lastTriggered}</span>
                        </div>
                      )}
                      {alert.triggerCount && (
                        <div className="info-item">
                          <span className="label">Total Triggers:</span>
                          <span className="value">{alert.triggerCount}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="alert-footer">
                    <button
                      className="btn-icon"
                      onClick={() => handleEdit(alert)}
                      title="Edit alert"
                    >
                      <Edit2 size={18} />
                    </button>
                    <button
                      className="btn-icon btn-danger"
                      onClick={() => handleDelete(alert.id)}
                      title="Delete alert"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {view === 'create' && (
        <AlertForm
          onSubmit={(alert) => {
            setAlerts([...alerts, { ...alert, id: `alert-${Date.now()}` }]);
            setView('list');
          }}
          onCancel={() => setView('list')}
        />
      )}

      {view === 'edit' && editingAlert && (
        <AlertForm
          alert={editingAlert}
          onSubmit={(alert) => {
            setAlerts(alerts.map(a => (a.id === editingAlert.id ? { ...alert, id: editingAlert.id } : a)));
            setView('list');
            setEditingAlert(null);
          }}
          onCancel={() => {
            setView('list');
            setEditingAlert(null);
          }}
        />
      )}
    </div>
  );
};

interface AlertFormProps {
  alert?: AlertConfig;
  onSubmit: (alert: AlertConfig) => void;
  onCancel: () => void;
}

const AlertForm: React.FC<AlertFormProps> = ({ alert, onSubmit, onCancel }) => {
  const [formData, setFormData] = useState<Omit<AlertConfig, 'id'>>(
    alert || {
      name: '',
      trigger: 'CRITICAL_THREAT',
      riskLevel: 'CRITICAL',
      notifyVia: ['EMAIL'],
      recipients: [''],
      enabled: true,
      createdDate: new Date().toISOString().split('T')[0],
      triggerCount: 0,
    }
  );

  const handleAddRecipient = () => {
    setFormData({
      ...formData,
      recipients: [...formData.recipients, ''],
    });
  };

  const handleRemoveRecipient = (idx: number) => {
    setFormData({
      ...formData,
      recipients: formData.recipients.filter((_, i) => i !== idx),
    });
  };

  const handleRecipientChange = (idx: number, value: string) => {
    const newRecipients = [...formData.recipients];
    newRecipients[idx] = value;
    setFormData({ ...formData, recipients: newRecipients });
  };

  const toggleNotifyChannel = (channel: 'EMAIL' | 'PUSH' | 'SMS' | 'WEBHOOK') => {
    const channels = formData.notifyVia.includes(channel)
      ? formData.notifyVia.filter(c => c !== channel)
      : [...formData.notifyVia, channel];
    setFormData({ ...formData, notifyVia: channels });
  };

  return (
    <div className="alert-form-container">
      <div className="form-section">
        <h2>{alert ? 'Edit Alert' : 'Create New Alert'}</h2>

        <div className="form-group">
          <label>Alert Name *</label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g., Critical Phishing Detected"
          />
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>Trigger Event *</label>
            <select
              value={formData.trigger}
              onChange={(e) => setFormData({ ...formData, trigger: e.target.value as any })}
            >
              <option value="CRITICAL_THREAT">Critical Threat Detected</option>
              <option value="HIGH_RISK">High Risk Email</option>
              <option value="PHISHING">Phishing Detected</option>
              <option value="MALWARE">Malware Detected</option>
              <option value="MULTIPLE_THREATS">Multiple Threats</option>
            </select>
          </div>

          <div className="form-group">
            <label>Risk Level *</label>
            <select
              value={formData.riskLevel}
              onChange={(e) => setFormData({ ...formData, riskLevel: e.target.value as any })}
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </div>
        </div>

        <div className="form-group">
          <label>Notification Channels *</label>
          <div className="channels-grid">
            {(['EMAIL', 'PUSH', 'SMS', 'WEBHOOK'] as const).map(channel => (
              <label key={channel} className="checkbox-label">
                <input
                  type="checkbox"
                  checked={formData.notifyVia.includes(channel)}
                  onChange={() => toggleNotifyChannel(channel)}
                />
                <span>{channel}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label>Recipients *</label>
          <div className="recipients-list">
            {formData.recipients.map((recipient, idx) => (
              <div key={idx} className="recipient-input-row">
                <input
                  type="email"
                  value={recipient}
                  onChange={(e) => handleRecipientChange(idx, e.target.value)}
                  placeholder="recipient@email.com"
                />
                {formData.recipients.length > 1 && (
                  <button
                    className="btn-remove"
                    onClick={() => handleRemoveRecipient(idx)}
                    type="button"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
            <button
              className="btn btn-secondary"
              onClick={handleAddRecipient}
              type="button"
            >
              <Plus size={16} />
              Add Recipient
            </button>
          </div>
        </div>

        <div className="form-group">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={formData.enabled}
              onChange={(e) => setFormData({ ...formData, enabled: e.target.checked })}
            />
            <span>Enable this alert</span>
          </label>
        </div>

        <div className="form-actions">
          <button className="btn btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={() => onSubmit(formData as AlertConfig)}>
            {alert ? 'Update Alert' : 'Create Alert'}
          </button>
        </div>
      </div>
    </div>
  );
};
