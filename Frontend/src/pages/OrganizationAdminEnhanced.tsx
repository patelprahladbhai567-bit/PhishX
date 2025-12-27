import { useState, useEffect } from 'react'
import { Users, AlertCircle, User, CheckCircle, Globe, Shield, Activity, Zap, Download } from 'lucide-react'
import api from '../services/api'
import { type Scan, type RiskLevel } from '../types'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import './OrganizationAdminEnhanced.css'

interface User {
  id: string
  email: string
  name: string
  role: string
  status: string
  connected: boolean
  pushoverUserKey?: string
  createdAt: string
  updatedAt: string
}

interface InviteFormData {
  email: string
  name: string
}

export const OrganizationAdminEnhanced: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'users' | 'invite' | 'scans' | 'analytics'>('users')
  const [users, setUsers] = useState<User[]>([])
  const [scans, setScans] = useState<Scan[]>([])
  const [analytics, setAnalytics] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [scansLoading, setScansLoading] = useState(false)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [orgName, setOrgName] = useState<string>('Organization')
  const [orgId, setOrgId] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterRisk, setFilterRisk] = useState<RiskLevel | 'ALL'>('ALL')
  
  // Date-based employee stats
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0])
  const [employeeStats, setEmployeeStats] = useState<any[]>([])
  
  // Invite Form
  const [inviteForm, setInviteForm] = useState<InviteFormData>({ email: '', name: '' })
  const [, setInviting] = useState(false)
  
  // Delete confirmation
  const [, setDeleteConfirm] = useState<string | null>(null)
  const [, setDeleting] = useState(false)

  // Load users on mount
  useEffect(() => {
    // Get orgId from user data in localStorage
    const userStr = localStorage.getItem('user')
    if (userStr) {
      try {
        const user = JSON.parse(userStr)
        if (user.orgId) {
          setOrgId(user.orgId)
        }
      } catch (e) {
        console.error('Failed to parse user data:', e)
      }
    }
    loadUsers()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Load scans when tab changes or orgId is set
  useEffect(() => {
    if (activeTab === 'scans' && orgId) {
      loadScans()
    }
    if (activeTab === 'analytics') {
      loadAnalytics()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, orgId])
  
  // Reload scans when filters change
  useEffect(() => {
    if (activeTab === 'scans' && orgId) {
      loadScans()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterRisk, searchTerm])

  // Load users list
  const loadUsers = async () => {
    setLoading(true)
    setError(null)
    try {
      console.log('🔄 Loading users...')
      const response = await api.listOrgUsers()
      console.log('✅ Users response:', response)
      
      // Handle different response structures - backend returns { success: true, data: users, users: users, organization: org }
      const usersList = response.data?.users || response.data?.data || []
      const validUsers = Array.isArray(usersList) ? usersList : []
      
      console.log(`📊 Found ${validUsers.length} users`)
      setUsers(validUsers)
      
      // Get organization name from response
      if (response.data?.organization?.name) {
        setOrgName(response.data.organization.name)
      } else {
        // Try to get org name from localStorage or user data
        const stored = localStorage.getItem('orgName')
        if (stored) setOrgName(stored)
      }
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || err.message || 'Failed to load users'
      setError(errorMessage)
      console.error('❌ Error loading users:', err)
      setUsers([]) // Set empty array on error
    } finally {
      setLoading(false)
      console.log('✅ Loading complete')
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  // Invite new user
  const _handleInviteUser = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!inviteForm.email || !inviteForm.name) {
      setError('Please fill in all fields')
      return
    }

    setInviting(true)
    setError(null)
    
    try {
      await api.inviteUser(inviteForm.email, inviteForm.name)

      setSuccess(`✅ Invitation sent to ${inviteForm.email}`)
      setInviteForm({ email: '', name: '' })
      setActiveTab('users')
      
      // Reload users
      setTimeout(() => {
        loadUsers()
        setSuccess(null)
      }, 2000)
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to send invitation')
    } finally {
      setInviting(false)
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  // Remove user
  const _handleRemoveUser = async (userId: string) => {
    setDeleting(true)
    setError(null)
    
    try {
      await api.removeOrgUser(userId)
      setSuccess('✅ User removed successfully')
      setDeleteConfirm(null)
      loadUsers()
      setTimeout(() => setSuccess(null), 2000)
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to remove user')
    } finally {
      setDeleting(false)
    }
  }

  // Load scans
  const loadScans = async () => {
    if (!orgId) {
      console.warn('⚠️ Organization ID not found, cannot load scans')
      setError('Organization ID not found')
      setScansLoading(false)
      return
    }

    setScansLoading(true)
    setError(null)
    try {
      console.log('🔄 Loading scans for org:', orgId)
      const response = await api.getOrgScans(orgId, 100, 0)
      console.log('✅ Scans response:', response)
      
      // Handle different response structures
      const scansList = response.data?.data?.scans || response.data?.scans || response.data || []
      const validScans = Array.isArray(scansList) ? scansList : []
      
      console.log(`📊 Found ${validScans.length} scans`)
      
      // Filter by risk level if needed
      let filtered = validScans
      if (filterRisk !== 'ALL') {
        filtered = validScans.filter((scan: Scan) => scan.riskLevel === filterRisk)
      }
      
      // Filter by search term
      if (searchTerm) {
        filtered = filtered.filter((scan: Scan) => 
          scan.from?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          scan.subject?.toLowerCase().includes(searchTerm.toLowerCase())
        )
      }
      
      setScans(filtered)
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || err.message || 'Failed to load scan history'
      console.error('❌ Failed to load scans:', err)
      setError(errorMessage)
      setScans([])
    } finally {
      setScansLoading(false)
      console.log('✅ Scans loading complete')
    }
  }
// eslint-disable-next-line @typescript-eslint/no-unused-vars
  
  // Get risk badge class
  const _getRiskBadgeClass = (level: RiskLevel) => {
    return `badge badge-${level.toLowerCase()}`
  }
// eslint-disable-next-line @typescript-eslint/no-unused-vars
  
  // Format date
  const _formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    const minutes = Math.floor(diff / 60000)
    const hours = Math.floor(diff / 3600000)
    const days = Math.floor(diff / 86400000)

    if (minutes < 1) return 'Just now'
    if (minutes < 60) return `${minutes}m ago`
    if (hours < 24) return `${hours}h ago`
    if (days < 7) return `${days}d ago`
    return date.toLocaleDateString()
  }

  // Load organization analytics
  const loadAnalytics = async () => {
    setAnalyticsLoading(true)
    setError(null)
    try {
      console.log('🔄 Loading analytics...')
      const response = await api.getOrgAnalyticsReport()
      console.log('✅ Analytics response:', response)
      
      // Handle different response structures
      const analyticsData = response.data?.data || response.data || null
      setAnalytics(analyticsData)
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || err.message || 'Failed to load analytics'
      setError(errorMessage)
      console.error('❌ Error loading analytics:', err)
      setAnalytics(null)
    } finally {
      setAnalyticsLoading(false)
      console.log('✅ Analytics loading complete')
    }
  }

  // Load employee risk statistics by date
  const loadEmployeeRiskStats = async (date: string) => {
    setAnalyticsLoading(true)
    setError(null)
    try {
      console.log('🔄 Loading employee risk stats for date:', date)
      
      // Get list of registered users in the organization
      const userResponse = await api.listOrgUsers()
      const registeredUsers = userResponse.data?.users || userResponse.data?.data || []
      const registeredEmails = new Set(
        Array.isArray(registeredUsers) 
          ? registeredUsers.map((u: any) => u.email?.toLowerCase())
          : []
      )
      
      console.log('📋 Registered employees:', Array.from(registeredEmails))
      
      // Fetch scans for the selected date
      const response = await api.getOrgScans(orgId || '', 1000, 0)
      const allScans = response.data?.data?.scans || response.data?.scans || response.data || []
      
      // Filter scans by selected date
      const selectedDateObj = new Date(date)
      const nextDate = new Date(selectedDateObj)
      nextDate.setDate(nextDate.getDate() + 1)
      
      const scansForDate = Array.isArray(allScans) ? allScans.filter((scan: any) => {
        const scanDate = new Date(scan.createdAt || scan.date)
        return scanDate >= selectedDateObj && scanDate < nextDate
      }) : []
      
      // Group scans by RECIPIENT (employee who received the email)
      // Only include registered employees
      const statsMap = new Map<string, any>()
      
      scansForDate.forEach((scan: any) => {
        // Use 'to' field for recipient email (employee who received the email)
        const email = scan.to || 'Unknown'
        const emailLower = email.toLowerCase()
        
        // IMPORTANT: Only count if recipient is a registered employee (not a forwarded email)
        if (!registeredEmails.has(emailLower)) {
          console.log(`⏭️ Skipping ${email} - not a registered employee`)
          return
        }
        
        const name = emailLower.split('@')[0] // Extract name from email
        
        if (!statsMap.has(emailLower)) {
          statsMap.set(emailLower, {
            email,
            name,
            userId: scan.userId || email,
            criticalCount: 0,
            highCount: 0,
            mediumCount: 0,
            lowCount: 0
          })
        }
        
        const stat = statsMap.get(emailLower)
        
        // Count by risk level
        const riskLevel = scan.riskLevel || 'LOW'
        if (riskLevel === 'CRITICAL') {
          stat.criticalCount += 1
        } else if (riskLevel === 'HIGH') {
          stat.highCount += 1
        } else if (riskLevel === 'MEDIUM') {
          stat.mediumCount += 1
        } else {
          stat.lowCount += 1
        }
      })
      
      // Convert to array and sort by number of CRITICAL emails first, then HIGH, then total emails
      const stats = Array.from(statsMap.values()).sort((a, b) => {
        // First priority: Critical count (descending)
        if (a.criticalCount !== b.criticalCount) {
          return b.criticalCount - a.criticalCount
        }
        // Second priority: High count (descending)
        if (a.highCount !== b.highCount) {
          return b.highCount - a.highCount
        }
        // Third priority: Total emails (descending)
        const aTotalEmails = a.criticalCount + a.highCount + a.mediumCount + a.lowCount
        const bTotalEmails = b.criticalCount + b.highCount + b.mediumCount + b.lowCount
        return bTotalEmails - aTotalEmails
      })
      
      console.log('✅ Employee stats loaded (filtered by registered users only):', stats)
      setEmployeeStats(stats)
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || err.message || 'Failed to load employee statistics'
      setError(errorMessage)
      console.error('❌ Error loading employee stats:', err)
      setEmployeeStats([])
    } finally {
      setAnalyticsLoading(false)
      console.log('✅ Employee stats loading complete')
    }
  }

  // Handle date change
  const handleDateChange = (newDate: string) => {
    setSelectedDate(newDate)
    setEmployeeStats([])
    setError(null)
  }

  // Download PDF function
  const downloadPDF = async () => {
    if (employeeStats.length === 0) {
      alert('Please load stats first!')
      return
    }

    try {
      const element = document.getElementById('analytics-table-container')
      if (!element) return

      const canvas = await html2canvas(element, {
        backgroundColor: '#0f1419',
        scale: 2,
        useCORS: true,
        allowTaint: true
      })

      const imgData = canvas.toDataURL('image/png')
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4'
      })

      const imgWidth = 280
      const imgHeight = (canvas.height * imgWidth) / canvas.width
      let heightLeft = imgHeight

      let position = 0

      // Add title
      pdf.setFontSize(16)
      pdf.setTextColor(0, 255, 0)
      pdf.text(`📊 Employee Risk Statistics Report`, 15, 15)
      
      pdf.setFontSize(10)
      pdf.setTextColor(150, 150, 150)
      pdf.text(`Date: ${selectedDate}`, 15, 25)
      pdf.text(`Organization: ${orgName}`, 15, 32)
      
      position = 40

      pdf.addImage(imgData, 'PNG', 15, position, imgWidth, imgHeight)
      heightLeft -= 280

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight
        pdf.addPage()
        pdf.addImage(imgData, 'PNG', 15, position, imgWidth, imgHeight)
        heightLeft -= 280
      }

      pdf.save(`Risk-Statistics-${selectedDate}.pdf`)
      console.log('✅ PDF downloaded successfully')
    } catch (err) {
      console.error('❌ Error generating PDF:', err)
      alert('Failed to generate PDF')
    }
  }

  return (
    <div className="org-admin-enhanced">
      {/* Live Cybersecurity Header */}
      <div className="org-admin-header">
        <div className="header-background">
          <div className="cyber-grid"></div>
          <div className="floating-orbs">
            <div className="orb orb-1"></div>
            <div className="orb orb-2"></div>
            <div className="orb orb-3"></div>
          </div>
        </div>
        
        <div className="header-content">
          <div className="header-top">
            <div className="header-icon">
              <Shield size={40} />
            </div>
            <h1>🌐 Security Operations Center</h1>
          </div>
          <p>Real-time team access & threat monitoring</p>
          
          {/* Live Stats */}
          <div className="live-stats">
            <div className="stat-item">
              <div className="stat-icon">
                <Users size={20} />
              </div>
              <div className="stat-info">
                <div className="stat-label">Active Users</div>
                <div className="stat-value">
                  {loading ? '...' : `${users.filter(u => u.connected).length}/${users.length}`}
                </div>
              </div>
            </div>
            <div className="stat-item">
              <div className="stat-icon">
                <Activity size={20} />
              </div>
              <div className="stat-info">
                <div className="stat-label">System Status</div>
                <div className="stat-value live-pulse">LIVE</div>
              </div>
            </div>
            <div className="stat-item">
              <div className="stat-icon">
                <Zap size={20} />
              </div>
              <div className="stat-info">
                <div className="stat-label">Security Level</div>
                <div className="stat-value">CRITICAL</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* World Map Visualization */}
      <div className="cyber-map-section">
        <div className="map-header">
          <Globe size={24} />
          <h2>Global Activity Map</h2>
        </div>
        <div className="map-wrapper">
          <svg viewBox="0 0 1600 1000" className="world-map" preserveAspectRatio="none">
            {/* Simple world map background */}
            <rect width="1600" height="1000" fill="#0a0f1f" />
            
            {/* Map continents outline (simplified) */}
            <g className="continents" fill="#1a2f4a" stroke="#00f0ff" strokeWidth="2">
              <path d="M 250,300 L 450,250 L 500,450 L 350,500 Z" /> {/* North America */}
              <path d="M 600,320 L 750,280 L 800,420 L 700,480 Z" /> {/* Europe */}
              <path d="M 800,350 L 1050,300 L 1100,550 L 900,600 Z" /> {/* Asia */}
              <path d="M 300,650 L 500,580 L 550,800 L 400,850 Z" /> {/* South America */}
              <path d="M 600,650 L 900,600 L 950,850 L 750,900 Z" /> {/* Africa */}
              <path d="M 1000,800 L 1200,750 L 1230,950 L 1050,980 Z" /> {/* Australia */}
            </g>
            
            {/* Live connection points */}
            {users.length > 0 && users.map((user, idx) => {
              const angle = (idx / users.length) * Math.PI * 2;
              const x = 800 + Math.cos(angle) * 300;
              const y = 500 + Math.sin(angle) * 250;
              return (
                <g key={user.id}>
                  <circle cx={x} cy={y} r="12" fill={user.connected ? '#00f0ff' : '#ff4757'} opacity="0.8" />
                  <circle cx={x} cy={y} r="12" fill={user.connected ? '#00f0ff' : '#ff4757'} opacity="0.3">
                    <animate attributeName="r" from="12" to="30" dur="2s" repeatCount="indefinite" />
                  </circle>
                  <text x={x} y={y + 35} fontSize="14" fill="#00f0ff" textAnchor="middle" className="map-label">
                    {orgName}
                  </text>
                </g>
              );
            })}
            
            {/* Connecting lines */}
            {users.length > 0 && users.map((user, idx) => {
              const angle = (idx / users.length) * Math.PI * 2;
              const x = 800 + Math.cos(angle) * 300;
              const y = 500 + Math.sin(angle) * 250;
              return (
                <line key={`line-${user.id}`} x1="800" y1="500" x2={x} y2={y} stroke="#00f0ff" strokeWidth="1.5" opacity="0.3" className="map-line" />
              );
            })}
          </svg>
          <div className="map-legend">
            <span className="legend-item"><span className="dot online"></span>Connected</span>
            <span className="legend-item"><span className="dot offline"></span>Pending</span>
          </div>
        </div>
      </div>

      {/* Alerts */}
      {error && (
        <div className="alert alert-error">
          <AlertCircle size={20} />
          <span>{error}</span>
          <button onClick={() => setError(null)}>&times;</button>
        </div>
      )}
      
      {success && (
        <div className="alert alert-success">
          <CheckCircle size={20} />
          <span>{success}</span>
          <button onClick={() => setSuccess(null)}>&times;</button>
        </div>
      )}

      {/* Tabs - Only Analytics */}
      <div className="tabs">
        <button
          className={`tab ${activeTab === 'analytics' ? 'active' : ''}`}
          onClick={() => setActiveTab('analytics')}
        >
          <Activity size={18} />
          Overview
        </button>
      </div>
      {/* TAB: Analytics Report */}
      {activeTab === 'analytics' && (
        <div className="tab-content">
          <div className="section">
            <h2>� Employee Risk Statistics by Date</h2>
            <p className="section-description">
              View all scanned emails from your organization with detailed risk analysis and threat intelligence.
            </p>

            {/* Search & Filters */}
            <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
              <input
                type="text"
                placeholder="Search by sender or subject..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  flex: 1,
                  minWidth: '200px',
                  padding: '0.75rem 1rem',
                  background: '#1a2332',
                  border: '2px solid #3a4557',
                  color: '#fff',
                  borderRadius: '6px',
                  fontSize: '0.95rem'
                }}
              />
              <select
                value={filterRisk}
                onChange={(e) => setFilterRisk(e.target.value as any)}
                style={{
                  padding: '0.75rem 1rem',
                  background: '#1a2332',
                  border: '2px solid #3a4557',
                  color: '#fff',
                  borderRadius: '6px',
                  cursor: 'pointer'
                }}
              >
                <option value="ALL">All Risk Levels</option>
                <option value="CRITICAL">🔴 Critical</option>
                <option value="HIGH">🟠 High</option>
                <option value="MEDIUM">🟡 Medium</option>
                <option value="LOW">🟢 Low</option>
              </select>
              <button
                onClick={loadScans}
                style={{
                  padding: '0.75rem 1.5rem',
                  background: '#00ff00',
                  color: '#000',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 'bold',
                  cursor: 'pointer'
                }}
              >
                🔄 Refresh
              </button>
            </div>

            {/* Loading State */}
            {scansLoading && (
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '3rem 2rem',
                background: '#1a2332',
                borderRadius: '8px',
                color: '#fff'
              }}>
                <div style={{
                  width: '40px',
                  height: '40px',
                  border: '4px solid #3a4557',
                  borderTop: '4px solid #00ff00',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite',
                  marginBottom: '1rem'
                }}></div>
                <p>Loading scans...</p>
              </div>
            )}

            {/* Empty State */}
            {!scansLoading && scans.length === 0 && (
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '3rem 2rem',
                background: '#1a2332',
                border: '2px dashed #3a4557',
                borderRadius: '8px',
                color: '#b0b0b0',
                textAlign: 'center'
              }}>
                <h3 style={{ color: '#fff', marginBottom: '0.5rem' }}>📭 No Scans Yet</h3>
                <p>Scanned emails will appear here</p>
              </div>
            )}

            {/* Scans Table */}
            {!scansLoading && scans.length > 0 && (
              <div style={{ overflowX: 'auto', borderRadius: '8px', border: '1px solid #3a4557' }}>
                <table style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  background: '#1a2332'
                }}>
                  <thead>
                    <tr style={{ background: '#252d3d', borderBottom: '2px solid #00ff00' }}>
                      <th style={{ padding: '1rem', textAlign: 'left', fontWeight: '700', color: '#00ff00', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>From</th>
                      <th style={{ padding: '1rem', textAlign: 'left', fontWeight: '700', color: '#00ff00', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Subject</th>
                      <th style={{ padding: '1rem', textAlign: 'left', fontWeight: '700', color: '#00ff00', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Risk Level</th>
                      <th style={{ padding: '1rem', textAlign: 'left', fontWeight: '700', color: '#00ff00', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Detections</th>
                      <th style={{ padding: '1rem', textAlign: 'left', fontWeight: '700', color: '#00ff00', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Date</th>
                      <th style={{ padding: '1rem', textAlign: 'left', fontWeight: '700', color: '#00ff00', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scans.filter((scan: any) => {
                      const matchesSearch = !searchTerm || 
                        (scan.from?.toLowerCase().includes(searchTerm.toLowerCase())) ||
                        (scan.subject?.toLowerCase().includes(searchTerm.toLowerCase()))
                      const matchesRisk = filterRisk === 'ALL' || scan.riskLevel === filterRisk
                      return matchesSearch && matchesRisk
                    }).map((scan: any) => (
                      <tr 
                        key={scan.id} 
                        style={{
                          borderBottom: '1px solid #2a3342',
                          borderLeft: `4px solid ${scan.riskLevel === 'CRITICAL' ? '#ff3b3b' : scan.riskLevel === 'HIGH' ? '#ff9500' : scan.riskLevel === 'MEDIUM' ? '#ffd700' : '#4caf50'}`
                        }}
                      >
                        <td style={{ padding: '1rem', color: '#00ff00', fontSize: '0.85rem', fontFamily: 'Courier New' }}>{scan.from || '-'}</td>
                        <td style={{ padding: '1rem', color: '#fff', maxWidth: '250px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {scan.subject || 'No subject'}
                          {scan.hasAttachments && ' 📎'}
                        </td>
                        <td style={{ padding: '1rem' }}>
                          <span style={{
                            display: 'inline-block',
                            padding: '0.4rem 0.8rem',
                            borderRadius: '4px',
                            fontSize: '0.75rem',
                            fontWeight: '700',
                            background: scan.riskLevel === 'CRITICAL' ? 'rgba(255, 59, 59, 0.2)' : scan.riskLevel === 'HIGH' ? 'rgba(255, 149, 0, 0.2)' : scan.riskLevel === 'MEDIUM' ? 'rgba(255, 215, 0, 0.2)' : 'rgba(76, 175, 80, 0.2)',
                            color: scan.riskLevel === 'CRITICAL' ? '#ff3b3b' : scan.riskLevel === 'HIGH' ? '#ff9500' : scan.riskLevel === 'MEDIUM' ? '#ffd700' : '#4caf50',
                            border: `1px solid ${scan.riskLevel === 'CRITICAL' ? '#ff3b3b' : scan.riskLevel === 'HIGH' ? '#ff9500' : scan.riskLevel === 'MEDIUM' ? '#ffd700' : '#4caf50'}`
                          }}>
                            {scan.riskLevel || 'LOW'}
                          </span>
                        </td>
                        <td style={{ padding: '1rem', fontSize: '0.85rem', color: '#b0b0b0' }}>
                          {scan.detectionScore ? `${scan.detectionScore.critical || 0}C ${scan.detectionScore.high || 0}H ${scan.detectionScore.medium || 0}M ${scan.detectionScore.low || 0}L` : '-'}
                        </td>
                        <td style={{ padding: '1rem', fontSize: '0.85rem', color: '#888' }}>
                          {scan.date ? new Date(scan.date).toLocaleDateString() : 'N/A'}
                        </td>
                        <td style={{ padding: '1rem', textAlign: 'center' }}>
                          <a href={`/scan/results/${scan.id}`} style={{ color: '#00ff00', textDecoration: 'none', fontWeight: 'bold', cursor: 'pointer' }}>👁️ View</a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: Analytics Overview */}
      {activeTab === 'analytics' && (
        <div className="tab-content">
          <div className="section">
            <h2>📊 Employee Risk Statistics by Date</h2>
            <p className="section-description">
              Select a date to view detailed risk statistics for all employees, including email counts and threat levels.
            </p>

            {/* Date Picker */}
            <div style={{ marginBottom: '2rem', display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <label htmlFor="dateFilter" style={{ fontWeight: '600', color: '#fff' }}>Select Date:</label>
                <input
                  id="dateFilter"
                  type="date"
                  value={selectedDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  style={{
                    padding: '0.75rem 1rem',
                    background: '#1a2332',
                    border: '2px solid #3a4557',
                    color: '#00ff00',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontWeight: '600'
                  }}
                />
              </div>
              <button
                onClick={() => loadEmployeeRiskStats(selectedDate)}
                disabled={analyticsLoading}
                style={{
                  padding: '0.75rem 1.5rem',
                  background: analyticsLoading ? '#666' : '#00ff00',
                  color: '#000',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 'bold',
                  cursor: analyticsLoading ? 'not-allowed' : 'pointer'
                }}
              >
                {analyticsLoading ? '🔄 Loading...' : '🔍 Load Stats'}
              </button>
              <button
                onClick={downloadPDF}
                disabled={employeeStats.length === 0}
                style={{
                  padding: '0.75rem 1.5rem',
                  background: employeeStats.length === 0 ? '#666' : '#ff6b35',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 'bold',
                  cursor: employeeStats.length === 0 ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}
              >
                <Download size={18} />
                Download PDF
              </button>
            </div>

            {/* Loading State */}
            {analyticsLoading && (
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '3rem 2rem',
                background: '#1a2332',
                borderRadius: '8px',
                color: '#fff'
              }}>
                <div style={{
                  width: '40px',
                  height: '40px',
                  border: '4px solid #3a4557',
                  borderTop: '4px solid #00ff00',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite',
                  marginBottom: '1rem'
                }}></div>
                <p>Loading employee risk statistics...</p>
              </div>
            )}

            {/* Error State */}
            {error && !analyticsLoading && (
              <div style={{
                padding: '1rem',
                background: 'rgba(255, 59, 59, 0.1)',
                border: '2px solid #ff3b3b',
                borderRadius: '6px',
                color: '#ff9b9b',
                marginBottom: '2rem'
              }}>
                <AlertCircle size={18} style={{ display: 'inline-block', marginRight: '0.5rem' }} />
                {error}
              </div>
            )}

            {/* Employee Risk Statistics Table */}
            {!analyticsLoading && employeeStats && employeeStats.length > 0 && (
              <div id="analytics-table-container" style={{ overflowX: 'auto', borderRadius: '8px', border: '1px solid #3a4557', padding: '1.5rem' }}>
                <table style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  background: '#1a2332'
                }}>
                  <thead>
                    <tr style={{ background: '#252d3d', borderBottom: '2px solid #00ff00' }}>
                      <th style={{ padding: '1rem', textAlign: 'left', fontWeight: '700', color: '#00ff00', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Employee</th>
                      <th style={{ padding: '1rem', textAlign: 'left', fontWeight: '700', color: '#00ff00', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Email</th>
                      <th style={{ padding: '1rem', textAlign: 'center', fontWeight: '700', color: '#00ff00', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Total Emails</th>
                      <th style={{ padding: '1rem', textAlign: 'center', fontWeight: '700', color: '#ff3b3b', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>🔴 Critical</th>
                      <th style={{ padding: '1rem', textAlign: 'center', fontWeight: '700', color: '#ff9500', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>🟠 High</th>
                      <th style={{ padding: '1rem', textAlign: 'center', fontWeight: '700', color: '#ffd700', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>🟡 Medium</th>
                      <th style={{ padding: '1rem', textAlign: 'center', fontWeight: '700', color: '#4caf50', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>🟢 Low</th>
                      <th style={{ padding: '1rem', textAlign: 'center', fontWeight: '700', color: '#00ff00', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Risk Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employeeStats.map((stat: any) => {
                      const totalEmails = (stat.lowCount || 0) + (stat.mediumCount || 0) + (stat.highCount || 0) + (stat.criticalCount || 0);
                      const riskPercentage = totalEmails > 0 ? ((stat.criticalCount || 0) * 100 + (stat.highCount || 0) * 50 + (stat.mediumCount || 0) * 20) / (totalEmails * 100) * 100 : 0;
                      
                      return (
                        <tr
                          key={stat.userId || stat.email}
                          style={{
                            borderBottom: '1px solid #2a3342',
                            borderLeft: `4px solid ${riskPercentage > 60 ? '#ff3b3b' : riskPercentage > 40 ? '#ff9500' : riskPercentage > 20 ? '#ffd700' : '#4caf50'}`
                          }}
                        >
                          <td style={{ padding: '1rem', color: '#fff', fontWeight: '600' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <div style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '50%',
                                background: riskPercentage > 60 ? '#ff3b3b' : riskPercentage > 40 ? '#ff9500' : riskPercentage > 20 ? '#ffd700' : '#4caf50',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#000',
                                fontWeight: 'bold',
                                fontSize: '0.8rem'
                              }}>
                                {(stat.name || stat.email)?.charAt(0).toUpperCase()}
                              </div>
                              <span>{stat.name || stat.email}</span>
                            </div>
                          </td>
                          <td style={{ padding: '1rem', color: '#00ff00', fontSize: '0.85rem', fontFamily: 'Courier New' }}>{stat.email}</td>
                          <td style={{ padding: '1rem', textAlign: 'center', color: '#fff', fontWeight: '600' }}>
                            {totalEmails}
                          </td>
                          <td style={{ padding: '1rem', textAlign: 'center' }}>
                            <span style={{
                              display: 'inline-block',
                              padding: '0.4rem 0.8rem',
                              borderRadius: '4px',
                              background: 'rgba(255, 59, 59, 0.2)',
                              color: '#ff3b3b',
                              fontWeight: '600',
                              fontSize: '0.85rem'
                            }}>
                              {stat.criticalCount || 0}
                            </span>
                          </td>
                          <td style={{ padding: '1rem', textAlign: 'center' }}>
                            <span style={{
                              display: 'inline-block',
                              padding: '0.4rem 0.8rem',
                              borderRadius: '4px',
                              background: 'rgba(255, 149, 0, 0.2)',
                              color: '#ff9500',
                              fontWeight: '600',
                              fontSize: '0.85rem'
                            }}>
                              {stat.highCount || 0}
                            </span>
                          </td>
                          <td style={{ padding: '1rem', textAlign: 'center' }}>
                            <span style={{
                              display: 'inline-block',
                              padding: '0.4rem 0.8rem',
                              borderRadius: '4px',
                              background: 'rgba(255, 215, 0, 0.2)',
                              color: '#ffd700',
                              fontWeight: '600',
                              fontSize: '0.85rem'
                            }}>
                              {stat.mediumCount || 0}
                            </span>
                          </td>
                          <td style={{ padding: '1rem', textAlign: 'center' }}>
                            <span style={{
                              display: 'inline-block',
                              padding: '0.4rem 0.8rem',
                              borderRadius: '4px',
                              background: 'rgba(76, 175, 80, 0.2)',
                              color: '#4caf50',
                              fontWeight: '600',
                              fontSize: '0.85rem'
                            }}>
                              {stat.lowCount || 0}
                            </span>
                          </td>
                          <td style={{ padding: '1rem', textAlign: 'center' }}>
                            <span style={{
                              display: 'inline-block',
                              padding: '0.4rem 0.8rem',
                              borderRadius: '4px',
                              background: riskPercentage > 60 ? 'rgba(255, 59, 59, 0.2)' : riskPercentage > 40 ? 'rgba(255, 149, 0, 0.2)' : riskPercentage > 20 ? 'rgba(255, 215, 0, 0.2)' : 'rgba(76, 175, 80, 0.2)',
                              color: riskPercentage > 60 ? '#ff3b3b' : riskPercentage > 40 ? '#ff9500' : riskPercentage > 20 ? '#ffd700' : '#4caf50',
                              fontWeight: '600',
                              fontSize: '0.85rem'
                            }}>
                              {riskPercentage.toFixed(1)}%
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Empty State */}
            {!analyticsLoading && (!employeeStats || employeeStats.length === 0) && !error && (
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '3rem 2rem',
                background: '#1a2332',
                border: '2px dashed #3a4557',
                borderRadius: '8px',
                color: '#b0b0b0',
                textAlign: 'center'
              }}>
                <h3 style={{ color: '#fff', marginBottom: '0.5rem' }}>📭 No Data Available</h3>
                <p>Select a date to view employee risk statistics</p>
              </div>
            )}

            {/* Summary Stats */}
            {employeeStats && employeeStats.length > 0 && (
              <div id="analytics-summary-container" style={{ marginTop: '2rem', padding: '1.5rem', background: '#1a2332', borderRadius: '8px', border: '1px solid #3a4557' }}>
                <h3 style={{ color: '#fff', marginBottom: '1rem' }}>📈 Summary for {selectedDate}</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                  <div style={{
                    padding: '1.5rem',
                    background: '#1a2332',
                    border: '1px solid #3a4557',
                    borderRadius: '6px'
                  }}>
                    <div style={{ fontSize: '0.85rem', color: '#888', marginBottom: '0.5rem' }}>Total Employees</div>
                    <div style={{ fontSize: '2rem', fontWeight: 'bold', color: '#00ff00' }}>
                      {employeeStats.length}
                    </div>
                  </div>
                  <div style={{
                    padding: '1.5rem',
                    background: '#1a2332',
                    border: '1px solid #3a4557',
                    borderRadius: '6px'
                  }}>
                    <div style={{ fontSize: '0.85rem', color: '#888', marginBottom: '0.5rem' }}>Total Emails</div>
                    <div style={{ fontSize: '2rem', fontWeight: 'bold', color: '#00ff00' }}>
                      {employeeStats.reduce((sum: number, stat: any) => sum + (stat.criticalCount || 0) + (stat.highCount || 0) + (stat.mediumCount || 0) + (stat.lowCount || 0), 0)}
                    </div>
                  </div>
                  <div style={{
                    padding: '1.5rem',
                    background: '#1a2332',
                    border: '1px solid #3a4557',
                    borderRadius: '6px'
                  }}>
                    <div style={{ fontSize: '0.85rem', color: '#888', marginBottom: '0.5rem' }}>🔴 Critical</div>
                    <div style={{ fontSize: '2rem', fontWeight: 'bold', color: '#ff3b3b' }}>
                      {employeeStats.reduce((sum: number, stat: any) => sum + (stat.criticalCount || 0), 0)}
                    </div>
                  </div>
                  <div style={{
                    padding: '1.5rem',
                    background: '#1a2332',
                    border: '1px solid #3a4557',
                    borderRadius: '6px'
                  }}>
                    <div style={{ fontSize: '0.85rem', color: '#888', marginBottom: '0.5rem' }}>🟠 High</div>
                    <div style={{ fontSize: '2rem', fontWeight: 'bold', color: '#ff9500' }}>
                      {employeeStats.reduce((sum: number, stat: any) => sum + (stat.highCount || 0), 0)}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

<style>{`
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
`}</style>

export default OrganizationAdminEnhanced

