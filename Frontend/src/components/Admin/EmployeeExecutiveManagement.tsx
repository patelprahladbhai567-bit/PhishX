import React, { useState, useEffect } from 'react'
import './EmployeeExecutiveManagement.css'
import api from '../../services/api'

interface Employee {
  id: string
  email: string
  name?: string
  isActive: boolean
  createdAt: string
}

interface Executive {
  id: string
  name: string
  email?: string
  title: string
  matchThreshold: number
  isActive: boolean
  createdAt: string
}

interface FraudDomain {
  id: string
  domain: string
  source: string
  severity: string
  isActive: boolean
  createdAt: string
}

interface Stats {
  total: number
  active: number
  inactive: number
}

export const EmployeeExecutiveManagement: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'employees' | 'executives' | 'fraud-domains'>('employees')
  
  // Employees
  const [employees, setEmployees] = useState<Employee[]>([])
  const [employeeStats, setEmployeeStats] = useState<Stats | null>(null)
  
  // Executives
  const [executives, setExecutives] = useState<Executive[]>([])
  const [newExecName, setNewExecName] = useState('')
  const [newExecEmail, setNewExecEmail] = useState('')
  const [newExecTitle, setNewExecTitle] = useState('')
  const [newExecThreshold, setNewExecThreshold] = useState(80)
  
  // Fraud Domains
  const [fraudDomains, setFraudDomains] = useState<FraudDomain[]>([])
  const [newFraudDomain, setNewFraudDomain] = useState('')
  const [fraudDomainSeverity, setFraudDomainSeverity] = useState('HIGH')
  
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(false)
  const [orgMembers, setOrgMembers] = useState<Array<{ id: string; email: string; name?: string }>>([])

  // Fetch organization members available to add
  const fetchOrgMembers = async () => {
    try {
      const response = await api.getOrgMembers()
      setOrgMembers(response.data?.data || [])
    } catch (err) {
      console.log('No org members available to add as employees')
    }
  }

  // Auto-add all org members as employees
  const handleAutoAddOrgMembers = async () => {
    if (orgMembers.length === 0) {
      setError('No organization members available to add')
      return
    }

    setLoading(true)
    let addedCount = 0
    let failedCount = 0

    try {
      for (const member of orgMembers) {
        try {
          await api.createOrgAdminEmployee({
            email: member.email,
            name: member.name,
          })
          addedCount++
        } catch (err) {
          failedCount++
          console.error(`Failed to add ${member.email}:`, err)
        }
      }

      if (addedCount > 0) {
        setSuccess(`✓ Added ${addedCount} employee${addedCount > 1 ? 's' : ''} from organization${failedCount > 0 ? ` (${failedCount} failed)` : ''}`)
        fetchEmployees()
        fetchOrgMembers()
        setTimeout(() => setSuccess(''), 3000)
      } else if (failedCount > 0) {
        setError(`Failed to add employees. Please try again.`)
      }
    } catch (err) {
      setError('Error adding organization members as employees')
    } finally {
      setLoading(false)
    }
  }

  // Fetch employees
  const fetchEmployees = async () => {
    try {
      const response = await api.getOrgAdminEmployees()
      setEmployees(response.data?.data || [])

      // Fetch stats
      const statsResponse = await api.getOrgAdminEmployeeStats()
      if (statsResponse.data?.data) {
        setEmployeeStats(statsResponse.data.data)
      }
    } catch (err) {
      setError('Failed to load employees')
    }
  }

  // Fetch executives
  const fetchExecutives = async () => {
    try {
      const response = await api.getOrgAdminExecutives()
      setExecutives(response.data?.data || [])
    } catch (err) {
      setError('Failed to load executives')
    }
  }

  // Fetch fraud domains
  const fetchFraudDomains = async () => {
    try {
      const response = await api.getFraudDomains()
      setFraudDomains(response.data?.data || [])
    } catch (err) {
      setError('Failed to load fraud domains')
    }
  }

  useEffect(() => {
    fetchEmployees()
    fetchExecutives()
    fetchFraudDomains()
    fetchOrgMembers()
  }, [])

  // Add executive
  const handleAddExecutive = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newExecName.trim() || !newExecTitle.trim()) {
      setError('Name and title are required')
      return
    }

    try {
      await api.createOrgAdminExecutive({
        name: newExecName.trim(),
        email: newExecEmail.trim() || undefined,
        title: newExecTitle.trim(),
        matchThreshold: newExecThreshold,
      })

      setSuccess(`Executive added: ${newExecName}`)
      setNewExecName('')
      setNewExecEmail('')
      setNewExecTitle('')
      setNewExecThreshold(80)
      fetchExecutives()
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add executive')
    }
  }

  // Delete employee
  const handleDeleteEmployee = async (id: string) => {
    if (!confirm('Are you sure you want to remove this employee?')) return

    try {
      await api.deleteOrgAdminEmployee(id)

      setSuccess('Employee removed successfully')
      fetchEmployees()
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete employee')
    }
  }

  // Delete executive
  const handleDeleteExecutive = async (id: string) => {
    if (!confirm('Are you sure you want to remove this executive?')) return

    try {
      await api.deleteOrgAdminExecutive(id)

      setSuccess('Executive removed successfully')
      fetchExecutives()
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete executive')
    }
  }

  // Add fraud domain
  const handleAddFraudDomain = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newFraudDomain.trim()) {
      setError('Domain is required')
      return
    }

    try {
      await api.createFraudDomain({
        domain: newFraudDomain.trim().toLowerCase(),
        severity: fraudDomainSeverity,
        source: 'MANUAL',
      })

      setSuccess(`Fraud domain added: ${newFraudDomain}`)
      setNewFraudDomain('')
      setFraudDomainSeverity('HIGH')
      fetchFraudDomains()
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add fraud domain')
    }
  }

  // Delete fraud domain
  const handleDeleteFraudDomain = async (id: string) => {
    if (!confirm('Are you sure you want to remove this fraud domain?')) return

    try {
      await api.deleteFraudDomain(id)

      setSuccess('Fraud domain removed successfully')
      fetchFraudDomains()
      setTimeout(() => setSuccess(''), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete fraud domain')
    }
  }

  const filteredEmployees = searchTerm
    ? employees.filter(e => 
        e.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        e.name?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : employees

  const filteredExecutives = searchTerm
    ? executives.filter(e => 
        e.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        e.email?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : executives

  return (
    <div className="employee-executive-management">
      <h2>👥 Employee & Executive Management</h2>
      <p>Manage your organization's employees and high-profile executives for security scanning</p>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {/* Tabs */}
      <div className="tabs">
        <button
          className={`tab-btn ${activeTab === 'employees' ? 'active' : ''}`}
          onClick={() => setActiveTab('employees')}
        >
          👨‍💼 Employees
          {employeeStats && <span className="tab-count">{employeeStats.total}</span>}
        </button>
        <button
          className={`tab-btn ${activeTab === 'executives' ? 'active' : ''}`}
          onClick={() => setActiveTab('executives')}
        >
          👔 High-Profile Executives
          <span className="tab-count">{executives.length}</span>
        </button>
        <button
          className={`tab-btn ${activeTab === 'fraud-domains' ? 'active' : ''}`}
          onClick={() => setActiveTab('fraud-domains')}
        >
          🚫 Fraud Domains
          <span className="tab-count">{fraudDomains.length}</span>
        </button>
      </div>

      {/* Employees Tab */}
      {activeTab === 'employees' && (
        <div className="tab-content">
          {/* Stats */}
          {employeeStats && (
            <div className="employee-stats">
              <div className="stat-item">
                <span className="stat-label">Total Employees</span>
                <span className="stat-value">{employeeStats.total}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Active</span>
                <span className="stat-value">{employeeStats.active}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Inactive</span>
                <span className="stat-value">{employeeStats.inactive}</span>
              </div>
            </div>
          )}

          {/* Auto-Add Organization Members */}
          {orgMembers.length > 0 && (
            <div className="auto-add-section" style={{
              backgroundColor: '#f0f7ff',
              border: '1px solid #0066cc',
              borderRadius: '8px',
              padding: '16px',
              marginBottom: '24px'
            }}>
              <h3>🚀 Quick Add Organization Members</h3>
              <p>Add {orgMembers.length} team member{orgMembers.length > 1 ? 's' : ''} from your organization as employees</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleAutoAddOrgMembers}
                disabled={loading}
                style={{ marginTop: '12px' }}
              >
                {loading ? 'Adding...' : `✓ Auto-Add ${orgMembers.length} Member${orgMembers.length > 1 ? 's' : ''}`}
              </button>
            </div>
          )}

          {/* Employees List */}
          <div className="list-container">
            <div className="list-header">
              <h3>Employee List</h3>
              <input
                type="text"
                placeholder="Search employees..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
              />
            </div>

            {filteredEmployees.length === 0 ? (
              <div className="empty-state">
                <p>No employees found</p>
              </div>
            ) : (
              <div className="list-table">
                {filteredEmployees.map((emp) => (
                  <div key={emp.id} className="list-item">
                    <div className="item-info">
                      <div className="item-title">{emp.name || emp.email}</div>
                      <div className="item-subtitle">{emp.email}</div>
                      <div className="item-meta">
                        Added {new Date(emp.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="item-actions">
                      <button
                        className={`status-btn ${emp.isActive ? 'active' : 'inactive'}`}
                      >
                        {emp.isActive ? '✓ Active' : '✗ Inactive'}
                      </button>
                      <button
                        className="btn-delete"
                        onClick={() => handleDeleteEmployee(emp.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Executives Tab */}
      {activeTab === 'executives' && (
        <div className="tab-content">
          {/* Add Executive Form */}
          <div className="add-form">
            <h3>Add High-Profile Executive</h3>
            <p className="form-description">
              Add executives to detect and prevent VIP spoofing attacks
            </p>
            <form onSubmit={handleAddExecutive}>
              <div className="form-row">
                <div className="form-group">
                  <label>Name *</label>
                  <input
                    type="text"
                    value={newExecName}
                    onChange={(e) => setNewExecName(e.target.value)}
                    placeholder="John CEO"
                  />
                </div>
                <div className="form-group">
                  <label>Title *</label>
                  <input
                    type="text"
                    value={newExecTitle}
                    onChange={(e) => setNewExecTitle(e.target.value)}
                    placeholder="CEO, CFO, etc."
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Email (optional)</label>
                  <input
                    type="email"
                    value={newExecEmail}
                    onChange={(e) => setNewExecEmail(e.target.value)}
                    placeholder="john@company.com"
                  />
                </div>
                <div className="form-group">
                  <label>Fuzzy Match Threshold ({newExecThreshold}%)</label>
                  <input
                    type="range"
                    min="50"
                    max="100"
                    value={newExecThreshold}
                    onChange={(e) => setNewExecThreshold(parseInt(e.target.value))}
                  />
                  <small>Lower = stricter matching, Higher = more lenient</small>
                </div>
              </div>
              <button type="submit" className="btn btn-primary">
                Add Executive
              </button>
            </form>
          </div>

          {/* Executives List */}
          <div className="list-container">
            <div className="list-header">
              <h3>High-Profile Executives</h3>
            </div>

            {filteredExecutives.length === 0 ? (
              <div className="empty-state">
                <p>No executives added yet</p>
              </div>
            ) : (
              <div className="list-table">
                {filteredExecutives.map((exec) => (
                  <div key={exec.id} className="list-item">
                    <div className="item-info">
                      <div className="item-title">{exec.name}</div>
                      <div className="item-subtitle">{exec.title}</div>
                      {exec.email && <div className="item-email">{exec.email}</div>}
                      <div className="item-meta">
                        Match Threshold: {exec.matchThreshold}%
                      </div>
                    </div>
                    <div className="item-actions">
                      <button
                        className={`status-btn ${exec.isActive ? 'active' : 'inactive'}`}
                      >
                        {exec.isActive ? '✓ Active' : '✗ Inactive'}
                      </button>
                      <button
                        className="btn-delete"
                        onClick={() => handleDeleteExecutive(exec.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Fraud Domains Tab */}
      {activeTab === 'fraud-domains' && (
        <div className="tab-content">
          {/* Add Fraud Domain Form */}
          <div className="add-form">
            <h3>Add Fraud Domain</h3>
            <p className="form-description">
              Add malicious or fraudulent domains to your organization's blacklist for detection
            </p>
            <form onSubmit={handleAddFraudDomain}>
              <div className="form-row">
                <div className="form-group" style={{ flex: 2 }}>
                  <label>Domain *</label>
                  <input
                    type="text"
                    value={newFraudDomain}
                    onChange={(e) => setNewFraudDomain(e.target.value)}
                    placeholder="example.com, malicious-site.org"
                  />
                  <small>Enter the domain without http:// or www://</small>
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Severity Level</label>
                  <select
                    value={fraudDomainSeverity}
                    onChange={(e) => setFraudDomainSeverity(e.target.value)}
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical</option>
                  </select>
                </div>
              </div>
              <button type="submit" className="btn btn-primary">
                Add Fraud Domain
              </button>
            </form>
          </div>

          {/* Fraud Domains List */}
          <div className="list-container">
            <div className="list-header">
              <h3>Fraud Domains Blacklist</h3>
              <input
                type="text"
                placeholder="Search domains..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
              />
            </div>

            {fraudDomains.filter(d =>
              !searchTerm || d.domain.toLowerCase().includes(searchTerm.toLowerCase())
            ).length === 0 ? (
              <div className="empty-state">
                <p>No fraud domains added yet</p>
              </div>
            ) : (
              <div className="list-table">
                {fraudDomains
                  .filter(d =>
                    !searchTerm || d.domain.toLowerCase().includes(searchTerm.toLowerCase())
                  )
                  .map((fraudDomain) => (
                    <div key={fraudDomain.id} className="list-item">
                      <div className="item-info">
                        <div className="item-title">{fraudDomain.domain}</div>
                        <div className="item-meta">
                          Added {new Date(fraudDomain.createdAt).toLocaleDateString()}
                        </div>
                        <div className="item-meta">
                          Source: {fraudDomain.source}
                        </div>
                      </div>
                      <div className="item-actions">
                        <span className={`severity-badge severity-${fraudDomain.severity.toLowerCase()}`}>
                          {fraudDomain.severity}
                        </span>
                        <button
                          className={`status-btn ${fraudDomain.isActive ? 'active' : 'inactive'}`}
                        >
                          {fraudDomain.isActive ? '✓ Active' : '✗ Inactive'}
                        </button>
                        <button
                          className="btn-delete"
                          onClick={() => handleDeleteFraudDomain(fraudDomain.id)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
