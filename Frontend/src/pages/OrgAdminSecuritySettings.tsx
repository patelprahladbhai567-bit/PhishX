import React from 'react'
import { useAuthStore } from '../store/authStore'
import { EmployeeExecutiveManagement } from '../components/Admin/EmployeeExecutiveManagement'
import './OrgAdminSecuritySettings.css'

export const OrgAdminSecuritySettingsPage: React.FC = () => {
  const { user } = useAuthStore()

  if (!user || (user.role?.toUpperCase() !== 'ADMIN' && user.role?.toUpperCase() !== 'SUPER_ADMIN')) {
    return (
      <div className="org-admin-security-settings-page">
        <div className="unauthorized">
          <h2>Access Denied</h2>
          <p>Only organization administrators can access this page</p>
        </div>
      </div>
    )
  }

  return (
    <div className="org-admin-security-settings-page">
      <div className="page-header">
        <h1>🔒 Security Settings</h1>
        <p>Manage employees and high-profile executives for security scanning</p>
      </div>

      <EmployeeExecutiveManagement />
    </div>
  )
}

export default OrgAdminSecuritySettingsPage
