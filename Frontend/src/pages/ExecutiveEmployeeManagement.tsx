import React, { useState, useEffect } from 'react'
import './ExecutiveEmployeeManagement.css'
import api from '../services/api'

interface Executive {
  id: string
  email: string
  name: string
  title?: string
  matchThreshold: number
  isActive: boolean
  createdAt: string
}

interface Employee {
  id: string
  email: string
  name: string
  isActive: boolean
  createdAt: string
}

type Tab = 'executives' | 'employees'

export const ExecutiveEmployeeManagement: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>('executives')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Executives
  const [executives, setExecutives] = useState<Executive[]>([])
  const [showExecForm, setShowExecForm] = useState(false)
  const [execFormData, setExecFormData] = useState({
    email: '',
    name: '',
    title: '',
    matchThreshold: 70,
  })
  const [editingExecId, setEditingExecId] = useState<string | null>(null)

  // Employees
  const [employees, setEmployees] = useState<Employee[]>([])
  const [showEmpForm, setShowEmpForm] = useState(false)
  const [empFormData, setEmpFormData] = useState({
    email: '',
    name: '',
  })
  const [editingEmpId, setEditingEmpId] = useState<string | null>(null)

  useEffect(() => {
    if (activeTab === 'executives') {
      loadExecutives()
    } else {
      loadEmployees()
    }
  }, [activeTab])

  // ==================== EXECUTIVES ====================

  const loadExecutives = async () => {
    try {
      setLoading(true)
      const response = await api.getExecutives()
      setExecutives(response.data.data || [])
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load executives')
    } finally {
      setLoading(false)
    }
  }

  const handleExecSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (editingExecId) {
        await api.updateExecutive(editingExecId, execFormData)
      } else {
        await api.createExecutive(execFormData)
      }
      setExecFormData({ email: '', name: '', title: '', matchThreshold: 70 })
      setEditingExecId(null)
      setShowExecForm(false)
      loadExecutives()
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save executive')
    }
  }

  const handleEditExec = (exec: Executive) => {
    setExecFormData({
      email: exec.email,
      name: exec.name,
      title: exec.title || '',
      matchThreshold: exec.matchThreshold,
    })
    setEditingExecId(exec.id)
    setShowExecForm(true)
  }

  const handleDeleteExec = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this executive?')) return
    try {
      await api.deleteExecutive(id)
      loadExecutives()
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete executive')
    }
  }

  // ==================== EMPLOYEES ====================

  const loadEmployees = async () => {
    try {
      setLoading(true)
      const response = await api.getEmployeesList()
      setEmployees(response.data.data || [])
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load employees')
    } finally {
      setLoading(false)
    }
  }

  const handleEmpSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (editingEmpId) {
        await api.updateEmployeeEntry(editingEmpId, empFormData)
      } else {
        await api.createEmployeeEntry(empFormData)
      }
      setEmpFormData({ email: '', name: '' })
      setEditingEmpId(null)
      setShowEmpForm(false)
      loadEmployees()
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save employee')
    }
  }

  const handleEditEmp = (emp: Employee) => {
    setEmpFormData({ email: emp.email, name: emp.name })
    setEditingEmpId(emp.id)
    setShowEmpForm(true)
  }

  const handleDeleteEmp = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this employee?')) return
    try {
      await api.deleteEmployeeEntry(id)
      loadEmployees()
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete employee')
    }
  }

  return (
    <div className="exec-emp-container">
      <div className="header">
        <h1>👔 Executive & Employee Management</h1>
        <p>Manage high-profile executives and internal employees for spoofing detection</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {/* Tabs */}
      <div className="tabs">
        <button
          className={`tab ${activeTab === 'executives' ? 'active' : ''}`}
          onClick={() => setActiveTab('executives')}
        >
          👔 High-Profile Executives ({executives.length})
        </button>
        <button
          className={`tab ${activeTab === 'employees' ? 'active' : ''}`}
          onClick={() => setActiveTab('employees')}
        >
          👥 Internal Employees ({employees.length})
        </button>
      </div>

      <div className="tab-content">
        {/* EXECUTIVES TAB */}
        {activeTab === 'executives' && (
          <div className="tab-pane">
            <div className="pane-header">
              <h2>High-Profile Executives</h2>
              <button
                className="btn-add"
                onClick={() => {
                  setEditingExecId(null)
                  setExecFormData({ email: '', name: '', title: '', matchThreshold: 70 })
                  setShowExecForm(!showExecForm)
                }}
              >
                {showExecForm ? '✕ Cancel' : '+ Add Executive'}
              </button>
            </div>

            {showExecForm && (
              <div className="form-section">
                <h3>{editingExecId ? 'Edit Executive' : 'Add New Executive'}</h3>
                <form onSubmit={handleExecSubmit}>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Email</label>
                      <input
                        type="email"
                        placeholder="ceo@company.com"
                        value={execFormData.email}
                        onChange={(e) =>
                          setExecFormData({ ...execFormData, email: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label>Name</label>
                      <input
                        type="text"
                        placeholder="John Doe"
                        value={execFormData.name}
                        onChange={(e) =>
                          setExecFormData({ ...execFormData, name: e.target.value })
                        }
                        required
                      />
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Title</label>
                      <input
                        type="text"
                        placeholder="Chief Executive Officer"
                        value={execFormData.title}
                        onChange={(e) =>
                          setExecFormData({ ...execFormData, title: e.target.value })
                        }
                      />
                    </div>
                    <div className="form-group">
                      <label>Match Threshold (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={execFormData.matchThreshold}
                        onChange={(e) =>
                          setExecFormData({
                            ...execFormData,
                            matchThreshold: parseInt(e.target.value),
                          })
                        }
                      />
                      <small>Fuzzy matching sensitivity (0-100)</small>
                    </div>
                  </div>
                  <button type="submit" className="btn-submit">
                    {editingExecId ? 'Update Executive' : 'Add Executive'}
                  </button>
                </form>
              </div>
            )}

            <div className="data-table">
              {loading ? (
                <div className="loading">Loading executives...</div>
              ) : executives.length === 0 ? (
                <div className="empty-state">No executives added yet. Add your first executive!</div>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Title</th>
                      <th>Match Threshold</th>
                      <th>Status</th>
                      <th>Added</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {executives.map((exec) => (
                      <tr key={exec.id}>
                        <td className="name-col">
                          <strong>{exec.name}</strong>
                        </td>
                        <td className="email-col">{exec.email}</td>
                        <td>{exec.title || '-'}</td>
                        <td>
                          <span className="threshold">{exec.matchThreshold}%</span>
                        </td>
                        <td>
                          <span
                            className={`status ${exec.isActive ? 'active' : 'inactive'}`}
                          >
                            {exec.isActive ? '✓ Active' : '✗ Inactive'}
                          </span>
                        </td>
                        <td className="date">
                          {new Date(exec.createdAt).toLocaleDateString()}
                        </td>
                        <td className="actions">
                          <button
                            className="btn-edit"
                            onClick={() => handleEditExec(exec)}
                            title="Edit"
                          >
                            ✏️
                          </button>
                          <button
                            className="btn-delete"
                            onClick={() => handleDeleteExec(exec.id)}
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
        )}

        {/* EMPLOYEES TAB */}
        {activeTab === 'employees' && (
          <div className="tab-pane">
            <div className="pane-header">
              <h2>Internal Employees</h2>
              <button
                className="btn-add"
                onClick={() => {
                  setEditingEmpId(null)
                  setEmpFormData({ email: '', name: '' })
                  setShowEmpForm(!showEmpForm)
                }}
              >
                {showEmpForm ? '✕ Cancel' : '+ Add Employee'}
              </button>
            </div>

            {showEmpForm && (
              <div className="form-section">
                <h3>{editingEmpId ? 'Edit Employee' : 'Add New Employee'}</h3>
                <form onSubmit={handleEmpSubmit}>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Email</label>
                      <input
                        type="email"
                        placeholder="employee@company.com"
                        value={empFormData.email}
                        onChange={(e) =>
                          setEmpFormData({ ...empFormData, email: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label>Name</label>
                      <input
                        type="text"
                        placeholder="Jane Employee"
                        value={empFormData.name}
                        onChange={(e) =>
                          setEmpFormData({ ...empFormData, name: e.target.value })
                        }
                        required
                      />
                    </div>
                  </div>
                  <button type="submit" className="btn-submit">
                    {editingEmpId ? 'Update Employee' : 'Add Employee'}
                  </button>
                </form>
              </div>
            )}

            <div className="data-table">
              {loading ? (
                <div className="loading">Loading employees...</div>
              ) : employees.length === 0 ? (
                <div className="empty-state">No employees added yet. Add your first employee!</div>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Status</th>
                      <th>Added</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employees.map((emp) => (
                      <tr key={emp.id}>
                        <td className="name-col">
                          <strong>{emp.name}</strong>
                        </td>
                        <td className="email-col">{emp.email}</td>
                        <td>
                          <span className={`status ${emp.isActive ? 'active' : 'inactive'}`}>
                            {emp.isActive ? '✓ Active' : '✗ Inactive'}
                          </span>
                        </td>
                        <td className="date">
                          {new Date(emp.createdAt).toLocaleDateString()}
                        </td>
                        <td className="actions">
                          <button
                            className="btn-edit"
                            onClick={() => handleEditEmp(emp)}
                            title="Edit"
                          >
                            ✏️
                          </button>
                          <button
                            className="btn-delete"
                            onClick={() => handleDeleteEmp(emp.id)}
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
        )}
      </div>
    </div>
  )
}

export default ExecutiveEmployeeManagement
