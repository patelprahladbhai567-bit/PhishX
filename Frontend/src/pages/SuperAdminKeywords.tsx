import React, { useState, useEffect } from 'react'
import { useAuthStore } from '../store/authStore'
import { RiskKeywordsManagement } from '../components/Admin/RiskKeywordsManagement'
import api from '../services/api'
import './SuperAdminKeywords.css'

export const SuperAdminKeywordsPage: React.FC = () => {
  const { user } = useAuthStore()
  const [organizations, setOrganizations] = useState<any[]>([])
  const [selectedOrgId, setSelectedOrgId] = useState('')

  useEffect(() => {
    // Fetch all organizations (for super admin)
    fetchOrganizations()
  }, [])

  const fetchOrganizations = async () => {
    try {
      const response = await api.getAllOrganizations()
      if (response && response.data) {
        setOrganizations(response.data)
        if (response.data && response.data.length > 0) {
          setSelectedOrgId(response.data[0].id)
        }
      }
    } catch (err) {
      console.error('Error fetching organizations:', err)
    }
  }

  if (!user || (user.role?.toUpperCase() !== 'SUPER_ADMIN' && user.role?.toUpperCase() !== 'ADMIN')) {
    return (
      <div className="super-admin-keywords-page">
        <div className="unauthorized">
          <h2>Access Denied</h2>
          <p>Only super administrators can access this page</p>
        </div>
      </div>
    )
  }

  return (
    <div className="super-admin-keywords-page">
      <div className="page-header">
        <h1>🔐 Risk Keywords Management</h1>
        <p>Manage risk keywords for all organizations</p>
      </div>

      {/* Organization Selector */}
      <div className="org-selector">
        <label>Select Organization:</label>
        <select
          value={selectedOrgId}
          onChange={(e) => setSelectedOrgId(e.target.value)}
        >
          <option value="">-- Select an organization --</option>
          {organizations.map((org) => (
            <option key={org.id} value={org.id}>
              {org.name}
            </option>
          ))}
        </select>
      </div>

      {/* Keywords Management Component */}
      {selectedOrgId ? (
        <RiskKeywordsManagement orgId={selectedOrgId} />
      ) : (
        <div className="empty-selection">
          <p>Please select an organization to manage keywords</p>
        </div>
      )}
    </div>
  )
}

export default SuperAdminKeywordsPage
