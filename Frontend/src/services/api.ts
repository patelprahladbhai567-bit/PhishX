import axios, { type AxiosInstance, type AxiosError } from 'axios';
import secureStorage from '../utils/secureStorage';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

class ApiService {
  private api: AxiosInstance;
  private csrfToken: string | null = null;

  constructor() {
    this.api = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
      withCredentials: true, // Enable sending cookies with requests
    });

    // Request interceptor to add token and CSRF token
    this.api.interceptors.request.use(
      (config) => {
        // Add authorization token from secure storage
        const token = secureStorage.getToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }

        // Add CSRF token if it exists (from previous response)
        if (this.csrfToken && (config.method === 'post' || config.method === 'put' || config.method === 'delete')) {
          config.headers['X-CSRF-Token'] = this.csrfToken;
        }

        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor for error handling and CSRF token extraction
    this.api.interceptors.response.use(
      (response) => {
        // Extract CSRF token from response headers if present
        const csrfToken = response.headers['x-csrf-token'];
        if (csrfToken) {
          this.csrfToken = csrfToken;
        }
        return response;
      },
      (error: AxiosError) => {
        if (error.response?.status === 401) {
          // Token expired or invalid - clear all auth data
          secureStorage.clearAuth();

          // Determine which login page to redirect to
          const userRole = secureStorage.getRole();
          const currentPath = window.location.pathname;

          if (currentPath.includes('super-admin') || userRole === 'SUPER_ADMIN') {
            window.location.href = '/super-admin/login';
          } else {
            window.location.href = '/login';
          }
        } else if (error.response?.status === 403) {
          // CSRF token validation failed or forbidden
          console.error('Access forbidden - possible CSRF attack or invalid permissions');
        }
        return Promise.reject(error);
      }
    );
  }

  /**
   * Set CSRF token manually (useful for testing or explicit token management)
   */
  setCSRFToken(token: string): void {
    this.csrfToken = token;
  }

  /**
   * Get current CSRF token
   */
  getCSRFToken(): string | null {
    return this.csrfToken;
  }

  // Auth APIs - Backend Routes
  adminSignup(payload: any) {
    return this.api.post('/auth/admin/signup', payload);
  }

  adminLogin(email: string, password: string) {
    return this.api.post('/auth/admin/login', { 
      email, 
      password 
    });
  }

  superAdminLogin(email: string, password: string) {
    return this.api.post('/admin/login', { email, password });
  }

  inviteUser(email: string, name: string) {
    return this.api.post('/auth/invite-user', { email, name });
  }

  verifyMagicLink(token: string) {
    return this.api.get(`/auth/verify-magic-link?token=${token}`);
  }

  activateMagicLink(token: string, password: string, pushoverUserKey?: string) {
    return this.api.post('/auth/activate-magic-link', { 
      token, 
      password,
      pushoverUserKey 
    });
  }

  resendMagicLink(email: string) {
    return this.api.post('/auth/resend-magic-link', { email });
  }

  initiateGoogleOAuth() {
    return this.api.get('/auth/google/oauth');
  }

  googleOAuthCallback(code: string, state: string) {
    return this.api.post('/auth/google/callback', { code, state });
  }

  initiateMicrosoftOAuth() {
    return this.api.get('/auth/microsoft/oauth');
  }

  microsoftOAuthCallback(code: string, state: string) {
    return this.api.post('/auth/microsoft/callback', { code, state });
  }

  getUserIntegrations() {
    return this.api.get('/auth/integrations');
  }

  disconnectIntegration(integrationId: string) {
    return this.api.post(`/auth/integrations/${integrationId}/disconnect`, {});
  }

  // Scanning APIs
  ingestEmail(payload: any) {
    return this.api.post('/scan/email', payload);
  }

  lookupByMessage(provider: string, messageId: string) {
    return this.api.get(`/scan/lookup?provider=${provider}&messageId=${messageId}`);
  }

  getScanHistory(limit = 25, offset = 0, filters: any = {}) {
    const params = new URLSearchParams({
      limit: limit.toString(),
      offset: offset.toString(),
      ...filters,
    });
    const url = `/scan/history?${params.toString()}`;
    console.log('[API] Calling endpoint:', url);
    console.log('[API] Base URL:', (this.api as any).defaults.baseURL);
    return this.api.get(url);
  }

  getOrgScans(orgId: string, limit = 100, offset = 0) {
    const params = new URLSearchParams({
      limit: limit.toString(),
      offset: offset.toString(),
    });
    return this.api.get(`/admin/organizations/${orgId}/scans?${params.toString()}`);
  }

  getScanById(scanId: string) {
    return this.api.get(`/scan/${scanId}`);
  }

  // Rules APIs
  createCustomRule(payload: any) {
    return this.api.post('/admin/custom-rules', payload);
  }

  getCustomRules(filters: any = {}) {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const orgId = user.orgId;
    const params = new URLSearchParams(filters);
    return this.api.get(`/admin/organizations/${orgId}/custom-rules?${params.toString()}`);
  }

  updateCustomRule(ruleId: string, payload: any) {
    return this.api.put(`/admin/custom-rules/${ruleId}`, payload);
  }

  deleteCustomRule(ruleId: string) {
    return this.api.delete(`/admin/custom-rules/${ruleId}`);
  }

  testCustomRules(payload: any) {
    return this.api.post('/admin/test-rules', payload);
  }

  // Organization Settings APIs
  getOrgSettings(orgId: string) {
    return this.api.get(`/admin/organizations/${orgId}/org-settings`);
  }

  saveOrgSettings(orgId: string, payload: any) {
    return this.api.post(`/admin/organizations/${orgId}/org-settings`, payload);
  }

  // Tickets APIs
  createTicket(payload: any) {
    return this.api.post('/scan/create-ticket', payload);
  }

  getTickets(filters: any = {}) {
    const params = new URLSearchParams(filters);
    return this.api.get(`/scan/tickets?${params.toString()}`);
  }

  updateTicket(ticketId: string, payload: any) {
    return this.api.put(`/scan/tickets/${ticketId}`, payload);
  }

  // Scan Results APIs
  getScanResults(scanId: string) {
    return this.api.get(`/scan/results/${scanId}`);
  }

  getScanStats() {
    return this.api.get('/scan/stats');
  }

  // User profile APIs
  updateUserProfile(payload: any) {
    return this.api.put('/user/profile', payload);
  }

  getUserProfile() {
    return this.api.get('/user/profile');
  }

  // Admin APIs
  getDashboard() {
    return this.api.get('/admin/dashboard');
  }

  listOrganizations() {
    return this.api.get('/admin/organizations');
  }

  createOrganization(payload: any) {
    return this.api.post('/admin/organizations', payload);
  }

  getOrganization(orgId: string) {
    return this.api.get(`/admin/organizations/${orgId}`);
  }

  updateOrganization(orgId: string, payload: any) {
    return this.api.put(`/admin/organizations/${orgId}`, payload);
  }

  deleteOrganization(orgId: string) {
    return this.api.delete(`/admin/organizations/${orgId}`);
  }

  getEmployees(orgId: string) {
    return this.api.get(`/admin/organizations/${orgId}/employees`);
  }

  addEmployee(orgId: string, payload: any) {
    return this.api.post(`/admin/organizations/${orgId}/employees`, payload);
  }

  updateEmployee(userId: string, payload: any) {
    return this.api.put(`/admin/employees/${userId}`, payload);
  }

  removeEmployee(userId: string) {
    return this.api.delete(`/admin/employees/${userId}`);
  }

  getOrgStatistics(orgId: string) {
    return this.api.get(`/admin/organizations/${orgId}/statistics`);
  }

  getAuditLogs(filters: any = {}) {
    const params = new URLSearchParams(filters);
    return this.api.get(`/admin/audit-logs?${params.toString()}`);
  }

  // Organization user management
  listOrgUsers(limit = 25, offset = 0, filters: any = {}) {
    const params = new URLSearchParams({
      limit: limit.toString(),
      offset: offset.toString(),
      ...filters,
    });
    return this.api.get(`/auth/org/users?${params.toString()}`);
  }

  updateOrgUser(userId: string, payload: any) {
    return this.api.put(`/auth/org/users/${userId}`, payload);
  }

  removeOrgUser(userId: string) {
    return this.api.delete(`/auth/org/users/${userId}`);
  }

  resendInviteLink(email: string) {
    return this.api.post('/auth/resend-invite', { email });
  }

  getOrgAnalyticsReport() {
    return this.api.get('/auth/org/analytics');
  }

  // Organization analytics - use getOrgAnalyticsReport() for org-member access
  getUserAnalytics(userId: string) {
    return this.api.get(`/admin/analytics/user/${userId}`);
  }

  getDetectionTrends(days = 30) {
    return this.api.get(`/admin/analytics/detection-trends?days=${days}`);
  }

  getTopThreats(limit = 10) {
    return this.api.get(`/admin/analytics/top-threats?limit=${limit}`);
  }

  getTopUsersByRisk() {
    return this.api.get('/admin/analytics/top-users-by-risk');
  }

  // Alerts APIs
  createAlert(payload: any) {
    return this.api.post('/scan/create-alert', payload);
  }

  getAlerts(filters: any = {}) {
    const params = new URLSearchParams(filters);
    return this.api.get(`/scan/alerts?${params.toString()}`);
  }

  // ==================== SUPER ADMIN APIs ====================
  
  /**
   * Create a new super admin user (Super Admin only)
   */
  createSuperAdmin(data: { email: string; password: string; name: string }) {
    return this.api.post('/admin/create-super-admin', data);
  }

  /**
   * Get super admin dashboard analytics
   */
  getSuperAdminDashboard() {
    return this.api.get('/admin/dashboard');
  }

  /**
   * List all organizations (Super Admin only)
   */
  getAllOrganizations() {
    return this.api.get('/admin/organizations');
  }

  /**
   * Create a new organization (Super Admin only)
   */
  createNewOrganization(data: {
    name: string;
    email?: string;
    phone?: string;
    address?: string;
    city?: string;
    country?: string;
  }) {
    return this.api.post('/admin/organizations', data);
  }

  /**
   * Get organization details with all employees
   */
  getOrganizationDetails(orgId: string) {
    return this.api.get(`/admin/organizations/${orgId}`);
  }

  /**
   * Update organization details
   */
  updateOrganizationDetails(orgId: string, data: any) {
    return this.api.put(`/admin/organizations/${orgId}`, data);
  }

  /**
   * Delete/suspend an organization
   */
  deleteOrganizationByAdmin(orgId: string) {
    return this.api.delete(`/admin/organizations/${orgId}`);
  }

  /**
   * Get detailed statistics for an organization
   */
  getOrganizationStatisticsAdmin(orgId: string) {
    return this.api.get(`/admin/organizations/${orgId}/statistics`);
  }

  /**
   * Get all scanned emails for an organization
   */
  getOrganizationScans(orgId: string, limit = 100, offset = 0) {
    const params = new URLSearchParams({
      limit: limit.toString(),
      offset: offset.toString(),
    });
    return this.api.get(`/admin/organizations/${orgId}/scans?${params.toString()}`);
  }

  /**
   * Get custom rules for an organization
   */
  getOrganizationCustomRules(orgId: string) {
    return this.api.get(`/admin/organizations/${orgId}/custom-rules`);
  }

  /**
   * Get organization analytics
   */
  getOrganizationAnalyticsAdmin() {
    return this.api.get(`/admin/analytics/organization`);
  }

  /**
   * Get user analytics (individual user detection report)
   */
  getUserAnalyticsReport(userId: string) {
    return this.api.get(`/admin/analytics/user/${userId}`);
  }

  /**
   * Get all system users (Super Admin only)
   */
  getAllSystemUsers() {
    return this.api.get('/admin/users');
  }

  // ==================== RISK KEYWORDS APIs ====================

  /**
   * Get all risk keywords for organization
   */
  getRiskKeywords(filters: any = {}) {
    const params = new URLSearchParams(filters);
    return this.api.get(`/admin/keywords?${params.toString()}`);
  }

  /**
   * Create a new risk keyword
   */
  createRiskKeyword(data: {
    keyword: string;
    level: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  }) {
    return this.api.post('/admin/keywords', data);
  }

  /**
   * Update a risk keyword
   */
  updateRiskKeyword(keywordId: string, data: any) {
    return this.api.put(`/admin/keywords/${keywordId}`, data);
  }

  /**
   * Delete a risk keyword
   */
  deleteRiskKeyword(keywordId: string) {
    return this.api.delete(`/admin/keywords/${keywordId}`);
  }

  /**
   * Get risk keywords statistics
   */
  getRiskKeywordsStats() {
    return this.api.get('/admin/keywords/stats');
  }

  // ==================== HIGH PROFILE EXECUTIVES APIs ====================

  /**
   * Get all high-profile executives
   */
  getExecutives(filters: any = {}) {
    const params = new URLSearchParams(filters);
    return this.api.get(`/admin/executives?${params.toString()}`);
  }

  /**
   * Create a new high-profile executive
   */
  createExecutive(data: {
    email: string;
    name: string;
    title?: string;
    matchThreshold?: number;
  }) {
    return this.api.post('/admin/executives', data);
  }

  /**
   * Update a high-profile executive
   */
  updateExecutive(executiveId: string, data: any) {
    return this.api.put(`/admin/executives/${executiveId}`, data);
  }

  /**
   * Delete a high-profile executive
   */
  deleteExecutive(executiveId: string) {
    return this.api.delete(`/admin/executives/${executiveId}`);
  }

  // ==================== EMPLOYEES APIs ====================

  /**
   * Get all employees
   */
  getEmployeesList(filters: any = {}) {
    const params = new URLSearchParams(filters);
    return this.api.get(`/admin/employees?${params.toString()}`);
  }

  /**
   * Create a new employee
   */
  createEmployeeEntry(data: {
    email: string;
    name: string;
  }) {
    return this.api.post('/admin/employees', data);
  }

  /**
   * Update employee details
   */
  updateEmployeeEntry(employeeId: string, data: any) {
    return this.api.put(`/admin/employees/${employeeId}`, data);
  }

  /**
   * Delete an employee entry
   */
  deleteEmployeeEntry(employeeId: string) {
    return this.api.delete(`/admin/employees/${employeeId}`);
  }

  /**
   * Get employee statistics
   */
  getEmployeesStats() {
    return this.api.get('/admin/employees/stats');
  }

  // ==================== VIRUSTOTAL APIs ====================

  /**
   * Scan a URL with VirusTotal
   */
  scanURLWithVT(url: string) {
    return this.api.post('/admin/virus-total/scan-url', { url });
  }

  /**
   * Scan text for URLs with VirusTotal
   */
  scanTextWithVT(text: string) {
    return this.api.post('/admin/virus-total/scan-text', { text });
  }

  /**
   * Get VirusTotal cache statistics
   */
  getVirusTotalStats() {
    return this.api.get('/admin/virus-total/stats');
  }

  // ==================== ADDITIONAL SCANNING APIs ====================

  /**
   * Lookup scan by provider and message ID
   */
  lookupScan(provider: string, messageId: string) {
    return this.api.get(`/scan/lookup?provider=${provider}&messageId=${messageId}`);
  }

  /**
   * Get rules (custom rules)
   */
  getRules(filters: any = {}) {
    const params = new URLSearchParams(filters);
    return this.api.get(`/admin/custom-rules?${params.toString()}`);
  }

  /**
   * Update a custom rule
   */
  updateRule(ruleId: string, data: any) {
    return this.api.put(`/admin/custom-rules/${ruleId}`, data);
  }

  /**
   * Delete a custom rule
   */
  deleteRule(ruleId: string) {
    return this.api.delete(`/admin/custom-rules/${ruleId}`);
  }

  // ==================== ORG-ADMIN EMPLOYEES APIs ====================

  /**
   * Get organization employees
   */
  getOrgAdminEmployees() {
    return this.api.get('/org-admin/employees');
  }

  /**
   * Create employee
   */
  createOrgAdminEmployee(data: { email: string; name?: string }) {
    return this.api.post('/org-admin/employees', data);
  }

  /**
   * Update employee
   */
  updateOrgAdminEmployee(employeeId: string, data: any) {
    return this.api.put(`/org-admin/employees/${employeeId}`, data);
  }

  /**
   * Delete employee
   */
  deleteOrgAdminEmployee(employeeId: string) {
    return this.api.delete(`/org-admin/employees/${employeeId}`);
  }

  /**
   * Get employee stats
   */
  getOrgAdminEmployeeStats() {
    return this.api.get('/org-admin/employees/stats');
  }

  // ==================== ORG-ADMIN EXECUTIVES APIs ====================

  /**
   * Get organization executives
   */
  getOrgAdminExecutives() {
    return this.api.get('/org-admin/executives');
  }

  /**
   * Create executive
   */
  createOrgAdminExecutive(data: { name: string; email?: string; title: string; matchThreshold: number }) {
    return this.api.post('/org-admin/executives', data);
  }

  /**
   * Update executive
   */
  updateOrgAdminExecutive(executiveId: string, data: any) {
    return this.api.put(`/org-admin/executives/${executiveId}`, data);
  }

  /**
   * Delete executive
   */
  deleteOrgAdminExecutive(executiveId: string) {
    return this.api.delete(`/org-admin/executives/${executiveId}`);
  }

  /**
   * Get organization members (users) available to add as employees
   */
  getOrgMembers() {
    return this.api.get('/org-admin/org-members');
  }

  // ==================== FRAUD DOMAINS APIs ====================

  /**
   * Get organization fraud domains
   */
  getFraudDomains() {
    return this.api.get('/org-admin/fraud-domains');
  }

  /**
   * Create fraud domain
   */
  createFraudDomain(data: { domain: string; severity: string; source: string }) {
    return this.api.post('/org-admin/fraud-domains', data);
  }

  /**
   * Delete fraud domain
   */
  deleteFraudDomain(fraudDomainId: string) {
    return this.api.delete(`/org-admin/fraud-domains/${fraudDomainId}`);
  }
}

export default new ApiService();
