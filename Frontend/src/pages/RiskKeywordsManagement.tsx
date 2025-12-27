import React, { useState, useEffect } from 'react'
import './RiskKeywordsManagement.css'
import api from '../services/api'

interface RiskKeyword {
  id: string
  keyword: string
  level: 'CRITICAL' | 'HIGH' | 'MEDIUM'
  wordCount: number
  isActive: boolean
  createdAt: string
}

interface Stats {
  critical: number
  high: number
  medium: number
  total: number
}

export const RiskKeywordsManagement: React.FC = () => {
  const [keywords, setKeywords] = useState<RiskKeyword[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [stats, setStats] = useState<Stats>({ critical: 0, high: 0, medium: 0, total: 0 })
  const [selectedLevel, setSelectedLevel] = useState<'ALL' | 'CRITICAL' | 'HIGH' | 'MEDIUM'>('ALL')

  // Form state
  const [showForm, setShowForm] = useState(false)
  const [formData, setFormData] = useState({
    keyword: '',
    level: 'CRITICAL' as 'CRITICAL' | 'HIGH' | 'MEDIUM',
  })
  const [editingId, setEditingId] = useState<string | null>(null)

  // Load keywords
  useEffect(() => {
    loadKeywords()
  }, [selectedLevel])

  const loadKeywords = async () => {
    try {
      setLoading(true)
      const params: any = {}
      if (selectedLevel !== 'ALL') {
        params.level = selectedLevel
      }
      const response = await api.getRiskKeywords(params)
      setKeywords(response.data.data || [])

      // Calculate stats
      if (response.data.stats) {
        setStats(response.data.stats)
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load keywords')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (editingId) {
        await api.updateRiskKeyword(editingId, formData)
      } else {
        await api.createRiskKeyword(formData)
      }
      setFormData({ keyword: '', level: 'CRITICAL' })
      setEditingId(null)
      setShowForm(false)
      loadKeywords()
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save keyword')
    }
  }

  const handleEdit = (keyword: RiskKeyword) => {
    setFormData({ keyword: keyword.keyword, level: keyword.level })
    setEditingId(keyword.id)
    setShowForm(true)
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this keyword?')) return

    try {
      await api.deleteRiskKeyword(id)
      loadKeywords()
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete keyword')
    }
  }

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'CRITICAL':
        return '#ff4444'
      case 'HIGH':
        return '#ff8800'
      case 'MEDIUM':
        return '#ffbb33'
      default:
        return '#888'
    }
  }

  const filteredKeywords = selectedLevel === 'ALL'
    ? keywords
    : keywords.filter(k => k.level === selectedLevel)

  return (
    <div className="risk-keywords-container">
      <div className="keywords-header">
        <h1>🔑 Risk Keywords Management</h1>
        <button 
          className="btn-add"
          onClick={() => {
            setEditingId(null)
            setFormData({ keyword: '', level: 'CRITICAL' })
            setShowForm(!showForm)
          }}
        >
          {showForm ? '✕ Cancel' : '+ Add Keyword'}
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {/* Statistics */}
      <div className="stats-grid">
        <div className="stat-card critical">
          <span className="stat-number">{stats.critical}</span>
          <span className="stat-label">Critical</span>
        </div>
        <div className="stat-card high">
          <span className="stat-number">{stats.high}</span>
          <span className="stat-label">High</span>
        </div>
        <div className="stat-card medium">
          <span className="stat-number">{stats.medium}</span>
          <span className="stat-label">Medium</span>
        </div>
        <div className="stat-card total">
          <span className="stat-number">{stats.total}</span>
          <span className="stat-label">Total Keywords</span>
        </div>
      </div>

      {/* Add/Edit Form */}
      {showForm && (
        <div className="keyword-form">
          <h3>{editingId ? 'Edit Keyword' : 'Add New Keyword'}</h3>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Keyword/Phrase</label>
              <input
                type="text"
                placeholder="e.g., urgent action required"
                value={formData.keyword}
                onChange={(e) => setFormData({ ...formData, keyword: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>Risk Level</label>
              <select
                value={formData.level}
                onChange={(e) => setFormData({ ...formData, level: e.target.value as any })}
              >
                <option value="CRITICAL">🔴 CRITICAL</option>
                <option value="HIGH">🟠 HIGH</option>
                <option value="MEDIUM">🟡 MEDIUM</option>
              </select>
            </div>
            <button type="submit" className="btn-submit">
              {editingId ? 'Update Keyword' : 'Add Keyword'}
            </button>
          </form>
        </div>
      )}

      {/* Filter Buttons */}
      <div className="filter-buttons">
        {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM'] as const).map((level) => (
          <button
            key={level}
            className={`filter-btn ${selectedLevel === level ? 'active' : ''}`}
            onClick={() => setSelectedLevel(level)}
          >
            {level === 'ALL' ? '📊 All' : level}
          </button>
        ))}
      </div>

      {/* Keywords Table */}
      <div className="keywords-table">
        {loading ? (
          <div className="loading">Loading keywords...</div>
        ) : filteredKeywords.length === 0 ? (
          <div className="empty-state">
            No keywords found. {selectedLevel !== 'ALL' && 'Try changing the filter.'}
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Keyword/Phrase</th>
                <th>Level</th>
                <th>Word Count</th>
                <th>Status</th>
                <th>Added</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredKeywords.map((keyword) => (
                <tr key={keyword.id}>
                  <td className="keyword-col">
                    <code>{keyword.keyword}</code>
                  </td>
                  <td>
                    <span
                      className="level-badge"
                      style={{
                        backgroundColor: getLevelColor(keyword.level),
                        color: 'white',
                        padding: '4px 8px',
                        borderRadius: '4px',
                        fontSize: '12px',
                        fontWeight: 'bold',
                      }}
                    >
                      {keyword.level}
                    </span>
                  </td>
                  <td>{keyword.wordCount}</td>
                  <td>
                    <span className={`status ${keyword.isActive ? 'active' : 'inactive'}`}>
                      {keyword.isActive ? '✓ Active' : '✗ Inactive'}
                    </span>
                  </td>
                  <td className="date">{new Date(keyword.createdAt).toLocaleDateString()}</td>
                  <td className="actions">
                    <button
                      className="btn-edit"
                      onClick={() => handleEdit(keyword)}
                      title="Edit"
                    >
                      ✏️
                    </button>
                    <button
                      className="btn-delete"
                      onClick={() => handleDelete(keyword.id)}
                      title="Delete"
                    >
                      🗑️
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

export default RiskKeywordsManagement
