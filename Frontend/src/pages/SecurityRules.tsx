import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, Eye, AlertTriangle } from 'lucide-react';
import api from '../services/api';
import { Spinner } from '../components/Common/Spinner';
import { Alert } from '../components/Common/Alert';
import './SecurityRules.css';

interface Rule {
  id: string;
  name: string;
  type: 'KEYWORD' | 'REGEX' | 'DOMAIN' | 'EXECUTIVE_SPOOF';
  pattern: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  description?: string;
  isActive: boolean;
  createdAt?: string;
}

export const SecurityRulesPage: React.FC = () => {
  const [rules, setRules] = useState<Rule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<'ALL' | Rule['type']>('ALL');
  const [view, setView] = useState<'list' | 'create' | 'edit'>('list');
  const [editingRule, setEditingRule] = useState<Rule | null>(null);

  useEffect(() => {
    fetchRules();
  }, []);

  const fetchRules = async () => {
    try {
      setLoading(true);
      const response = await api.getRules({});
      setRules(response.data?.data || []);
      setError(null);
    } catch (err: any) {
      console.error('Fetch rules error:', err);
      setError(err.response?.data?.error || 'Failed to load rules');
    } finally {
      setLoading(false);
    }
  };

  const filteredRules = filterType === 'ALL'
    ? rules
    : rules.filter(r => r.type === filterType);

  const getSeverityColor = (severity: Rule['severity']): string => {
    const colors: Record<Rule['severity'], string> = {
      LOW: '#4ade80',
      MEDIUM: '#ffd700',
      HIGH: '#ff6b35',
      CRITICAL: '#ff0051',
    };
    return colors[severity];
  };

  const handleToggleActive = async (ruleId: string, currentStatus: boolean) => {
    try {
      await api.updateRule(ruleId, { isActive: !currentStatus });
      fetchRules();
    } catch (err) {
      console.error('Update rule error:', err);
    }
  };

  const handleDelete = async (ruleId: string) => {
    if (window.confirm('Are you sure you want to delete this rule?')) {
      try {
        await api.deleteRule(ruleId);
        fetchRules();
      } catch (err) {
        console.error('Delete rule error:', err);
      }
    }
  };

  const handleEdit = (rule: Rule) => {
    setEditingRule(rule);
    setView('edit');
  };

  if (loading) {
    return <Spinner fullscreen message="Loading rules..." />;
  }

  return (
    <div className="security-rules">
      <div className="page-header">
        <h1>Security Rules</h1>
        <p>Manage email scanning rules and patterns</p>
      </div>

      {error && <Alert type="error" message={error} />}

      {view === 'list' && (
        <>
          <div className="rules-toolbar">
            <div className="filter-group">
              <label>Filter by Type:</label>
              <select value={filterType} onChange={(e) => setFilterType(e.target.value as any)}>
                <option value="ALL">All Rules</option>
                <option value="KEYWORD">Keyword</option>
                <option value="REGEX">Regex</option>
                <option value="DOMAIN">Domain</option>
                <option value="EXECUTIVE_SPOOF">Executive Spoof</option>
              </select>
            </div>

            <button className="btn btn-primary" onClick={() => setView('create')}>
              <Plus size={18} />
              Create Rule
            </button>
          </div>

          <div className="rules-table">
            <div className="table-header">
              <div className="col-name">Rule Name</div>
              <div className="col-type">Type</div>
              <div className="col-pattern">Pattern</div>
              <div className="col-severity">Severity</div>
              <div className="col-actions">Actions</div>
            </div>

            {filteredRules.length === 0 ? (
              <div className="table-empty">
                <AlertTriangle size={48} />
                <p>No rules found</p>
              </div>
            ) : (
              filteredRules.map(rule => (
                <div key={rule.id} className="table-row">
                  <div className="col-name">
                    <div className="rule-status" style={{ opacity: rule.isActive ? 1 : 0.5 }}>
                      <input
                        type="checkbox"
                        checked={rule.isActive}
                        onChange={() => handleToggleActive(rule.id, rule.isActive)}
                        className="toggle-checkbox"
                      />
                      <div>
                        <strong>{rule.name}</strong>
                        {rule.description && <p className="description">{rule.description}</p>}
                      </div>
                    </div>
                  </div>

                  <div className="col-type">
                    <span className="badge badge-secondary">{rule.type}</span>
                  </div>

                  <div className="col-pattern">
                    <code>{rule.pattern.substring(0, 30)}{rule.pattern.length > 30 ? '...' : ''}</code>
                  </div>

                  <div className="col-severity">
                    <span 
                      className="badge severity-badge"
                      style={{ 
                        backgroundColor: `${getSeverityColor(rule.severity)}20`,
                        color: getSeverityColor(rule.severity),
                        borderColor: getSeverityColor(rule.severity)
                      }}
                    >
                      {rule.severity}
                    </span>
                  </div>

                  <div className="col-actions">
                    <button 
                      className="btn-icon" 
                      onClick={() => handleEdit(rule)}
                      title="Edit rule"
                    >
                      <Edit2 size={18} />
                    </button>
                    <button 
                      className="btn-icon btn-danger" 
                      onClick={() => handleDelete(rule.id)}
                      title="Delete rule"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="rules-summary">
            <div className="summary-card">
              <h4>📊 Rules Summary</h4>
              <div className="summary-grid">
                <div className="summary-item">
                  <span className="label">Total Rules</span>
                  <span className="value">{rules.length}</span>
                </div>
                <div className="summary-item">
                  <span className="label">Active Rules</span>
                  <span className="value">{rules.filter(r => r.isActive).length}</span>
                </div>
                <div className="summary-item">
                  <span className="label">Total Rules</span>
                  <span className="value">{rules.length}</span>
                </div>
                <div className="summary-item">
                  <span className="label">Critical Rules</span>
                  <span className="value">{rules.filter(r => r.severity === 'CRITICAL' || r.severity === 'HIGH').length}</span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {view === 'create' && (
        <RuleForm 
          onSubmit={(rule) => {
            setRules([...rules, { ...rule, id: `rule-${Date.now()}` }]);
            setView('list');
          }}
          onCancel={() => setView('list')}
        />
      )}

      {view === 'edit' && editingRule && (
        <RuleForm 
          rule={editingRule}
          onSubmit={(rule) => {
            setRules(rules.map(r => r.id === editingRule.id ? { ...rule, id: editingRule.id } : r));
            setView('list');
            setEditingRule(null);
          }}
          onCancel={() => {
            setView('list');
            setEditingRule(null);
          }}
        />
      )}
    </div>
  );
};

interface RuleFormProps {
  rule?: Rule;
  onSubmit: (rule: Rule) => void;
  onCancel: () => void;
}

const RuleForm: React.FC<RuleFormProps> = ({ rule, onSubmit, onCancel }) => {
  const [formData, setFormData] = useState<Omit<Rule, 'id'>>(
    rule ? { ...rule } : {
      name: '',
      type: 'KEYWORD',
      pattern: '',
      severity: 'MEDIUM',
      description: '',
      isActive: true,
    }
  );

  const [testResults, setTestResults] = useState<any>(null);
  const [testText, setTestText] = useState('');

  const handleTest = () => {
    // Simulate pattern matching
    const isMatch = formData.type === 'KEYWORD'
      ? formData.pattern.split('|').some(keyword => testText.toLowerCase().includes(keyword.trim().toLowerCase()))
      : testText.includes(formData.pattern);

    setTestResults({
      matched: isMatch,
      matchCount: isMatch ? 1 : 0,
    });
  };

  return (
    <div className="rule-form-container">
      <div className="form-section">
        <h2>{rule ? 'Edit Rule' : 'Create New Rule'}</h2>

        <div className="form-group">
          <label>Rule Name *</label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g., Urgent Action Required"
          />
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>Rule Type *</label>
            <select
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value as Rule['type'] })}
            >
              <option value="KEYWORD">Keyword</option>
              <option value="REGEX">Regex Pattern</option>
              <option value="DOMAIN">Domain</option>
              <option value="EXECUTIVE_SPOOF">Executive Spoof</option>
            </select>
          </div>

          <div className="form-group">
            <label>Severity *</label>
            <select
              value={formData.severity}
              onChange={(e) => setFormData({ ...formData, severity: e.target.value as Rule['severity'] })}
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </div>
        </div>

        <div className="form-group">
          <label>Pattern *</label>
          <textarea
            value={formData.pattern}
            onChange={(e) => setFormData({ ...formData, pattern: e.target.value })}
            placeholder={formData.type === 'KEYWORD' ? 'keyword1|keyword2|keyword3' : 'Enter pattern...'}
            rows={4}
          />
          <small>
            {formData.type === 'KEYWORD' && 'Use | to separate multiple keywords'}
            {formData.type === 'REGEX' && 'Use standard regex syntax'}
            {formData.type === 'DOMAIN' && 'Enter domain to block'}
            {formData.type === 'EXECUTIVE_SPOOF' && 'Enter executive domain'}
          </small>
        </div>

        <div className="form-group">
          <label>Description</label>
          <textarea
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="What does this rule detect?"
            rows={3}
          />
        </div>

        <div className="form-divider"></div>

        <div className="test-section">
          <h3>🧪 Test Rule Pattern</h3>
          <textarea
            value={testText}
            onChange={(e) => setTestText(e.target.value)}
            placeholder="Paste sample text to test the rule against..."
            rows={4}
            className="test-input"
          />
          <button className="btn btn-secondary" onClick={handleTest}>
            <Eye size={16} />
            Test Pattern
          </button>

          {testResults && (
            <div className={`test-results ${testResults.matched ? 'matched' : 'no-match'}`}>
              {testResults.matched ? (
                <>
                  <span className="result-icon">✓ Match Found</span>
                  <p>The pattern matched {testResults.matchCount} time(s) in the test text.</p>
                </>
              ) : (
                <>
                  <span className="result-icon">✗ No Match</span>
                  <p>The pattern did not match the test text.</p>
                </>
              )}
            </div>
          )}
        </div>

        <div className="form-actions">
          <button className="btn btn-secondary" onClick={onCancel}>Cancel</button>
          <button className="btn btn-primary" onClick={() => onSubmit(formData as Rule)}>
            {rule ? 'Update Rule' : 'Create Rule'}
          </button>
        </div>
      </div>
    </div>
  );
};
