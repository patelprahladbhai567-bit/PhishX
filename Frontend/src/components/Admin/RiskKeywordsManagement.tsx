import React, { useState, useEffect } from 'react'
import './RiskKeywordsManagement.css'

interface Keyword {
  id: string
  keyword: string
  level: 'critical' | 'high' | 'medium'
  wordCount: number
  isActive: boolean
  createdAt: string
}

interface KeywordStats {
  critical: number
  high: number
  medium: number
  total: number
}

export const RiskKeywordsManagement: React.FC<{ orgId: string }> = ({ orgId }) => {
  const [keywords, setKeywords] = useState<Keyword[]>([])
  const [stats, setStats] = useState<KeywordStats | null>(null)
  const [loading, setLoading] = useState(false)
  const [newKeyword, setNewKeyword] = useState('')
  const [selectedLevel, setSelectedLevel] = useState<'critical' | 'high' | 'medium'>('medium')
  const [filter, setFilter] = useState<'all' | 'critical' | 'high' | 'medium'>('all')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Fetch keywords
  const fetchKeywords = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/admin/keywords?orgId=${orgId}`)
      if (!response.ok) throw new Error('Failed to fetch keywords')
      const data = await response.json()
      setKeywords(data.data || [])

      // Fetch stats
      const statsResponse = await fetch(`/api/admin/keywords/stats/${orgId}`)
      if (statsResponse.ok) {
        const statsData = await statsResponse.json()
        setStats(statsData.data)
      }
    } catch (err) {
      setError('Failed to load keywords')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchKeywords()
  }, [orgId])

  // Add keyword
  const handleAddKeyword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newKeyword.trim()) {
      setError('Keyword cannot be empty')
      return
    }

    try {
      const response = await fetch('/api/admin/keywords', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId,
          keyword: newKeyword.trim(),
          level: selectedLevel,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to add keyword')
      }

      setSuccess(`Keyword added: "${newKeyword}"`)
      setNewKeyword('')
      fetchKeywords()
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add keyword')
    }
  }

  // Delete keyword
  const handleDeleteKeyword = async (id: string) => {
    if (!confirm('Are you sure you want to delete this keyword?')) return

    try {
      const response = await fetch(`/api/admin/keywords/${id}`, {
        method: 'DELETE',
      })

      if (!response.ok) throw new Error('Failed to delete keyword')

      setSuccess('Keyword deleted successfully')
      fetchKeywords()
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete keyword')
    }
  }

  // Toggle active status
  const handleToggleActive = async (id: string, currentStatus: boolean) => {
    try {
      const response = await fetch(`/api/admin/keywords/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !currentStatus }),
      })

      if (!response.ok) throw new Error('Failed to update keyword')

      fetchKeywords()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update keyword')
    }
  }

  const filteredKeywords = filter === 'all'
    ? keywords
    : keywords.filter(kw => kw.level === filter)

  const getLevelColor = (level: string) => {
    switch (level) {
      case 'critical': return '#d32f2f'
      case 'high': return '#f57c00'
      case 'medium': return '#fbc02d'
      default: return '#666'
    }
  }

  const getLevelBgColor = (level: string) => {
    switch (level) {
      case 'critical': return '#ffebee'
      case 'high': return '#fff3e0'
      case 'medium': return '#fffde7'
      default: return '#f5f5f5'
    }
  }

  return (
    <div className="risk-keywords-management">
      <h2>🔐 Risk Keywords Management</h2>
      <p>Manage critical, high, and medium risk keywords for your organization</p>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {/* Stats */}
      {stats && (
        <div className="keywords-stats">
          <div className="stat-card critical">
            <div className="stat-number">{stats.critical}</div>
            <div className="stat-label">Critical Keywords</div>
          </div>
          <div className="stat-card high">
            <div className="stat-number">{stats.high}</div>
            <div className="stat-label">High Keywords</div>
          </div>
          <div className="stat-card medium">
            <div className="stat-number">{stats.medium}</div>
            <div className="stat-label">Medium Keywords</div>
          </div>
          <div className="stat-card total">
            <div className="stat-number">{stats.total}</div>
            <div className="stat-label">Total Keywords</div>
          </div>
        </div>
      )}

      {/* Add Keyword Form */}
      <div className="add-keyword-form">
        <h3>Add New Keyword</h3>
        <form onSubmit={handleAddKeyword}>
          <div className="form-group">
            <label>Keyword Phrase</label>
            <input
              type="text"
              value={newKeyword}
              onChange={(e) => setNewKeyword(e.target.value)}
              placeholder="e.g., 'urgent wire transfer', 'verify account', 'click here'"
            />
            <small>Enter keyword phrase. Multi-word keywords are supported.</small>
          </div>

          <div className="form-group">
            <label>Risk Level</label>
            <select
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value as any)}
            >
              <option value="medium">Medium Risk</option>
              <option value="high">High Risk</option>
              <option value="critical">Critical Risk</option>
            </select>
          </div>

          <button type="submit" className="btn btn-primary">
            Add Keyword
          </button>
        </form>
      </div>

      {/* Filter Buttons */}
      <div className="filter-buttons">
        <button
          className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
          onClick={() => setFilter('all')}
        >
          All ({keywords.length})
        </button>
        <button
          className={`filter-btn critical ${filter === 'critical' ? 'active' : ''}`}
          onClick={() => setFilter('critical')}
        >
          Critical
        </button>
        <button
          className={`filter-btn high ${filter === 'high' ? 'active' : ''}`}
          onClick={() => setFilter('high')}
        >
          High
        </button>
        <button
          className={`filter-btn medium ${filter === 'medium' ? 'active' : ''}`}
          onClick={() => setFilter('medium')}
        >
          Medium
        </button>
      </div>

      {/* Keywords Table */}
      <div className="keywords-table-container">
        {loading ? (
          <div className="loading">Loading keywords...</div>
        ) : filteredKeywords.length === 0 ? (
          <div className="empty-state">
            <p>No keywords found</p>
          </div>
        ) : (
          <table className="keywords-table">
            <thead>
              <tr>
                <th>Keyword</th>
                <th>Risk Level</th>
                <th>Words</th>
                <th>Status</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredKeywords.map((kw) => (
                <tr key={kw.id}>
                  <td>
                    <code>{kw.keyword}</code>
                  </td>
                  <td>
                    <span
                      className="level-badge"
                      style={{
                        backgroundColor: getLevelBgColor(kw.level),
                        color: getLevelColor(kw.level),
                      }}
                    >
                      {kw.level.toUpperCase()}
                    </span>
                  </td>
                  <td>{kw.wordCount}</td>
                  <td>
                    <button
                      className={`status-badge ${kw.isActive ? 'active' : 'inactive'}`}
                      onClick={() => handleToggleActive(kw.id, kw.isActive)}
                    >
                      {kw.isActive ? '✓ Active' : '✗ Inactive'}
                    </button>
                  </td>
                  <td>{new Date(kw.createdAt).toLocaleDateString()}</td>
                  <td>
                    <button
                      className="btn-delete"
                      onClick={() => handleDeleteKeyword(kw.id)}
                    >
                      Delete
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
