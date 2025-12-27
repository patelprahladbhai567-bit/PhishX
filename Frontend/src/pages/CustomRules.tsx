import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api from '../services/api';
import { Alert } from '../components/Common/Alert';
import { Spinner } from '../components/Common/Spinner';
import { Settings, Plus, Edit2, Trash2, RefreshCw, Shield } from 'lucide-react';
import './CustomRules.css';

const ruleSchema = z.object({
  name: z.string().min(3, 'Rule name required'),
  type: z.enum(['KEYWORD', 'REGEX', 'DOMAIN']),
  pattern: z.string().min(1, 'Pattern required'),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH']),
});

type RuleFormData = z.infer<typeof ruleSchema>;

interface Rule {
  id: string;
  orgId: string;
  name: string;
  type: string;
  pattern: string;
  severity: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export const CustomRules: React.FC = () => {
  const [rules, setRules] = useState<Rule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<RuleFormData>({
    resolver: zodResolver(ruleSchema),
    defaultValues: {
      severity: 'MEDIUM',
      type: 'KEYWORD',
    },
  });

  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const orgId = user.orgId;

  useEffect(() => {
    if (orgId) {
      fetchRules();
    }
  }, [orgId]);

  const fetchRules = async () => {
    try {
      setLoading(true);
      setError(null);
      console.log('Fetching rules for orgId:', orgId);
      const response = await api.getCustomRules();
      console.log('Rules response:', response.data);
      const rulesData = Array.isArray(response.data.data) ? response.data.data : response.data.data?.rules || [];
      console.log('Rules data:', rulesData);
      setRules(rulesData);
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Failed to load rules';
      setError(msg);
      console.error('Error fetching rules:', err);
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (data: RuleFormData) => {
    try {
      setSaving(true);
      setError(null);

      const payload = {
        ...data,
        orgId,
      };

      if (editingId) {
        const updateResp = await api.updateCustomRule(editingId, payload);
        console.log('Update response:', updateResp.data);
        setSuccess('Rule updated successfully');
      } else {
        const createResp = await api.createCustomRule(payload);
        console.log('Create response:', createResp.data);
        setSuccess('Rule created successfully');
      }

      reset();
      setShowForm(false);
      setEditingId(null);
      setTimeout(() => fetchRules(), 500);
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Failed to save rule';
      setError(msg);
      console.error('Error saving rule:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (rule: Rule) => {
    setEditingId(rule.id);
    setValue('name', rule.name);
    setValue('type', rule.type as any);
    setValue('pattern', rule.pattern);
    setValue('severity', rule.severity as any);
    setShowForm(true);
  };

  const handleDelete = async (ruleId: string) => {
    if (window.confirm('Are you sure you want to delete this rule?')) {
      try {
        setDeleting(ruleId);
        setError(null);

        await api.deleteCustomRule(ruleId);

        setSuccess('Rule deleted successfully');
        setRules(rules.filter(r => r.id !== ruleId));
      } catch (err: any) {
        const msg = err?.response?.data?.error || 'Failed to delete rule';
        setError(msg);
        console.error('Error deleting rule:', err);
      } finally {
        setDeleting(null);
      }
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'HIGH':
        return '#ff4757';
      case 'MEDIUM':
        return '#ffc107';
      case 'LOW':
        return '#4caf50';
      default:
        return '#a0a0b0';
    }
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingId(null);
    reset();
  };

  return (
    <div className="custom-rules">
      <div className="cr-header">
        <div className="cr-title-section">
          <Settings size={32} className="cr-icon" />
          <div>
            <h1>Custom Security Rules</h1>
            <p>Create and manage organization-specific detection rules</p>
          </div>
        </div>
        <div className="cr-actions">
          <button
            className="btn btn-primary"
            onClick={() => setShowForm(!showForm)}
          >
            <Plus size={20} />
            New Rule
          </button>
          <button className="btn btn-secondary" onClick={fetchRules}>
            <RefreshCw size={20} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <Alert
          type="error"
          title="Error"
          message={error}
          onClose={() => setError(null)}
        />
      )}

      {success && (
        <Alert
          type="success"
          title="Success"
          message={success}
          onClose={() => setSuccess(null)}
        />
      )}

      {showForm && (
        <div className="rule-form-container">
          <h2>{editingId ? 'Edit Rule' : 'Create New Rule'}</h2>
          <form onSubmit={handleSubmit(onSubmit)} className="rule-form">
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="name">Rule Name</label>
                <input
                  id="name"
                  type="text"
                  placeholder="e.g., Suspicious Keyword Detection"
                  {...register('name')}
                  className={errors.name ? 'error' : ''}
                />
                {errors.name && (
                  <span className="error-message">{errors.name.message}</span>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="type">Rule Type</label>
                <select
                  id="type"
                  {...register('type')}
                  className={errors.type ? 'error' : ''}
                >
                  <option value="KEYWORD">Keyword Match</option>
                  <option value="REGEX">Regular Expression</option>
                  <option value="DOMAIN">Domain Match</option>
                </select>
                {errors.type && (
                  <span className="error-message">{errors.type.message}</span>
                )}
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="pattern">Pattern/Value</label>
                <input
                  id="pattern"
                  type="text"
                  placeholder="Enter the pattern to match"
                  {...register('pattern')}
                  className={errors.pattern ? 'error' : ''}
                />
                {errors.pattern && (
                  <span className="error-message">{errors.pattern.message}</span>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="severity">Severity Level</label>
                <select
                  id="severity"
                  {...register('severity')}
                  className={errors.severity ? 'error' : ''}
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                </select>
                {errors.severity && (
                  <span className="error-message">{errors.severity.message}</span>
                )}
              </div>
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? <Spinner /> : editingId ? 'Update Rule' : 'Create Rule'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleCloseForm}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="rules-section">
        <div className="section-header">
          <h2>Active Rules ({rules.length})</h2>
        </div>

        {loading ? (
          <div className="loading-container">
            <Spinner />
          </div>
        ) : rules.length === 0 ? (
          <div className="empty-state">
            <Shield size={48} />
            <p>No custom rules yet. Create your first rule to get started.</p>
          </div>
        ) : (
          <div className="rules-grid">
            {rules.map((rule) => (
              <div key={rule.id} className="rule-card">
                <div className="rule-header">
                  <div className="rule-info">
                    <h3>{rule.name}</h3>
                    <p className="rule-type">{rule.type}</p>
                  </div>
                  <span
                    className="severity-badge"
                    style={{ backgroundColor: getSeverityColor(rule.severity) }}
                  >
                    {rule.severity}
                  </span>
                </div>

                <div className="rule-content">
                  <div className="pattern-section">
                    <label>Pattern:</label>
                    <code>{rule.pattern}</code>
                  </div>

                  <div className="meta-section">
                    <span className="status">
                      {rule.isActive ? (
                        <span className="active">✓ Active</span>
                      ) : (
                        <span className="inactive">✗ Inactive</span>
                      )}
                    </span>
                    <span className="date">
                      Created: {new Date(rule.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <div className="rule-actions">
                  <button
                    className="action-btn edit"
                    onClick={() => handleEdit(rule)}
                    title="Edit rule"
                  >
                    <Edit2 size={16} />
                  </button>
                  <button
                    className="action-btn delete"
                    onClick={() => handleDelete(rule.id)}
                    disabled={deleting === rule.id}
                    title="Delete rule"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rules-info">
        <h3>Rule Types Guide</h3>
        <div className="info-grid">
          <div className="info-card">
            <h4>Keyword Match</h4>
            <p>Matches exact keywords or phrases in email content</p>
            <p style={{ fontSize: '0.85em', color: '#666', marginTop: '8px' }}>Example: "urgent action required", "verify account"</p>
          </div>
          <div className="info-card">
            <h4>Regular Expression</h4>
            <p>Advanced pattern matching using regex patterns</p>
            <p style={{ fontSize: '0.85em', color: '#666', marginTop: '8px' }}>Example: ^[^@]+@domain\.com$</p>
          </div>
          <div className="info-card">
            <h4>Domain Match</h4>
            <p>Identifies suspicious domain variations and lookalikes</p>
            <p style={{ fontSize: '0.85em', color: '#666', marginTop: '8px' }}>Example: company-domain.com, company2.com</p>
          </div>
        </div>
      </div>
    </div>
  );
};
