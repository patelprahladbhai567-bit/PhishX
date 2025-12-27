import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { RegisterPage } from './components/Auth/RegisterPage';
import { OrgAdminLogin } from './components/Auth/OrgAdminLogin';
import { SuperAdminLogin } from './components/Auth/SuperAdminLogin';
import { Header } from './components/Common/Header';
import { Sidebar } from './components/Common/Sidebar';
import { RoleBasedRoute } from './components/Common/RoleBasedRoute';
import { ScanDetailsPage } from './pages/ScanDetails';
import { ScanHistoryPage } from './pages/ScanHistory';
import { IntegrationsPage } from './pages/Integrations';
import { SecurityRulesPage } from './pages/SecurityRules';

import { AnalyticsPage } from './pages/Analytics';
import { AdminDashboardPage } from './pages/AdminDashboard';
import { SuperAdminDashboardEnhanced } from './pages/SuperAdminDashboardEnhanced';

import { Dashboard } from './pages/Dashboard';
import { EmployeeManagement } from './pages/EmployeeManagement';
import { EmployeeAnalytics } from './pages/EmployeeAnalytics';
import { CustomRules } from './pages/CustomRules';
import { OrganizationSettings } from './pages/OrganizationSettings';
import { SettingsPage } from './pages/Profile';
import Onboarding from './pages/Onboarding';
import OrganizationAdminEnhanced from './pages/OrganizationAdminEnhanced';
import SuperAdminKeywordsPage from './pages/SuperAdminKeywords';
import OrgAdminSecuritySettingsPage from './pages/OrgAdminSecuritySettings';
import './styles/globals.css';
import './App.css';

const DashboardLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="dashboard-layout">
    <Header />
    <div className="main-content">
      <Sidebar />
      <main className="content">
        {children}
      </main>
    </div>
  </div>
);

function App() {
  const { initializeAuth, isAuthenticated } = useAuthStore();

  useEffect(() => {
    initializeAuth();
  }, []);

  return (
    <Router>
      <Routes>
        {/* Public Onboarding Route - No auth needed */}
        <Route path="/onboarding" element={<Onboarding />} />

        {/* Scan History Routes - Auth handled by component */}
        <Route path="/scans/history" element={<DashboardLayout><ScanHistoryPage /></DashboardLayout>} />
        <Route path="/scans/history-debug" element={<ScanHistoryPage />} />

        {/* Super Admin Routes */}
        <Route path="/super-admin/login" element={<SuperAdminLogin />} />
        <Route path="/super-admin/dashboard" element={<SuperAdminDashboardEnhanced />} />

        {/* Backward compatibility - old Super Admin login path */}
        <Route path="/admin/login" element={<SuperAdminLogin />} />

        {/* Public Routes */}
        {!isAuthenticated && (
          <>
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login-2fa" element={<OrgAdminLogin />} />
            <Route path="/" element={<Navigate to="/login-2fa" replace />} />
            <Route path="/login" element={<Navigate to="/login-2fa" replace />} />
          </>
        )}

        {/* Protected Routes */}
        {isAuthenticated && (
          <>
            {/* Organization Admin Routes */}
            <Route
              path="/org-admin"
              element={
                <RoleBasedRoute allowedRoles={['ADMIN']}>
                  <DashboardLayout>
                    <OrganizationAdminEnhanced />
                  </DashboardLayout>
                </RoleBasedRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <DashboardLayout>
                  <Dashboard />
                </DashboardLayout>
              }
            />
            <Route
              path="/scans/:scanId"
              element={
                <DashboardLayout>
                  <ScanDetailsPage />
                </DashboardLayout>
              }
            />
            <Route
              path="/integrations"
              element={
                <DashboardLayout>
                  <IntegrationsPage />
                </DashboardLayout>
              }
            />
            <Route
              path="/rules"
              element={
                <DashboardLayout>
                  <SecurityRulesPage />
                </DashboardLayout>
              }
            />
            
            <Route
              path="/analytics"
              element={
                <DashboardLayout>
                  <AnalyticsPage />
                </DashboardLayout>
              }
            />
            <Route
              path="/admin"
              element={
                <DashboardLayout>
                  <AdminDashboardPage />
                </DashboardLayout>
              }
            />
            
            <Route
              path="/employees"
              element={
                <DashboardLayout>
                  <EmployeeManagement />
                </DashboardLayout>
              }
            />
            <Route
              path="/team-management"
              element={
                <DashboardLayout>
                  <EmployeeManagement />
                </DashboardLayout>
              }
            />
            <Route
              path="/employees/analytics"
              element={
                <DashboardLayout>
                  <EmployeeAnalytics />
                </DashboardLayout>
              }
            />
            <Route
              path="/custom-rules"
              element={
                <DashboardLayout>
                  <CustomRules />
                </DashboardLayout>
              }
            />
            <Route
              path="/org-admin/settings"
              element={
                <RoleBasedRoute allowedRoles={['ADMIN', 'ORG_MEMBER']}>
                  <DashboardLayout>
                    <OrganizationSettings />
                  </DashboardLayout>
                </RoleBasedRoute>
              }
            />
            <Route
              path="/settings/profile"
              element={
                <DashboardLayout>
                  <SettingsPage />
                </DashboardLayout>
              }
            />
            <Route
              path="/security-settings"
              element={
                <RoleBasedRoute allowedRoles={['ADMIN', 'SUPER_ADMIN']}>
                  <DashboardLayout>
                    <OrgAdminSecuritySettingsPage />
                  </DashboardLayout>
                </RoleBasedRoute>
              }
            />
            <Route
              path="/super-admin/keywords"
              element={
                <DashboardLayout>
                  <SuperAdminKeywordsPage />
                </DashboardLayout>
              }
            />
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
          </>
        )}

        {/* Catch all */}
        <Route path="*" element={<Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />} />
      </Routes>
    </Router>
  );
}

export default App;
