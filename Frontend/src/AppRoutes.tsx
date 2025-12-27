import React from 'react'
import { Routes, Route } from 'react-router-dom'

// Pages
import Onboarding from './pages/Onboarding'
import OAuthCallback from './pages/OAuthCallback'
import OrganizationAdminEnhanced from './pages/OrganizationAdminEnhanced'
import { ScanHistoryPage } from './pages/ScanHistory'
import { ScanDetailsPage } from './pages/ScanDetails'
import { Dashboard } from './pages/Dashboard'
import { AnalyticsPage } from './pages/Analytics'
import RiskKeywordsManagement from './pages/RiskKeywordsManagement'
import ExecutiveEmployeeManagement from './pages/ExecutiveEmployeeManagement'
import VirusTotalScanner from './pages/VirusTotalScanner'

// Import other pages as needed

interface AppRoutesProps {
  isAuthenticated: boolean
  isAdmin: boolean
}

export const AppRoutes: React.FC<AppRoutesProps> = ({ isAuthenticated, isAdmin }) => {
  return (
    <Routes>
      {/* Onboarding - Public */}
      <Route path="/onboarding" element={<Onboarding />} />
      
      {/* OAuth Callback - Public */}
      <Route path="/auth/oauth-success" element={<OAuthCallback />} />
      <Route path="/auth/oauth-error" element={<OAuthCallback />} />

      {/* Organization Admin Dashboard - Protected */}
      {isAuthenticated && isAdmin && (
        <Route path="/org-admin" element={<OrganizationAdminEnhanced />} />
      )}

      {/* Authenticated Routes */}
      {isAuthenticated && (
        <>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/scan/history" element={<ScanHistoryPage />} />
          <Route path="/scans/history" element={<ScanHistoryPage />} />
          <Route path="/scan/results/:scanId" element={<ScanDetailsPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          
          {/* Admin Protected Routes */}
          {isAdmin && (
            <>
              <Route path="/admin/keywords" element={<RiskKeywordsManagement />} />
              <Route path="/admin/security-settings" element={<ExecutiveEmployeeManagement />} />
              <Route path="/admin/virus-total" element={<VirusTotalScanner />} />
            </>
          )}
        </>
      )}

      {/* Add other routes here */}
    </Routes>
  )
}

export default AppRoutes
