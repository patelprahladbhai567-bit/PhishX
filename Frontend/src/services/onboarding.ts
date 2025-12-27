import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const api = axios.create({
  baseURL: API_URL,
})

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('authToken')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Onboarding Service
export const onboardingService = {
  // Step 0: Verify Email
  verifyEmail: (token: string) =>
    api.post('/auth/verify-email', { token }),

  // Step 1: Set Password & Pushover
  setPassword: (token: string, password: string, pushoverUserKey?: string) =>
    api.post('/auth/set-password', {
      token,
      password,
      pushoverUserKey,
    }),

  // Step 2: Connect Email Service
  connectEmailService: (
    token: string,
    provider: string,
    accessToken: string,
    refreshToken?: string,
    email?: string
  ) =>
    api.post('/auth/connect-email-service', {
      token,
      provider,
      accessToken,
      refreshToken,
      email,
    }),

  // Resend magic link
  resendMagicLink: (email: string) =>
    api.post('/auth/resend-magic-link', { email }),
}

// User Management Service
export const userManagementService = {
  // Get organization users
  getOrgUsers: () => api.get('/auth/org/users'),

  // Invite new user
  inviteUser: (email: string, name: string) =>
    api.post('/auth/invite-user', { email, name }),

  // Update user
  updateOrgUser: (userId: string, data: any) =>
    api.put(`/auth/org/users/${userId}`, data),

  // Remove user
  removeOrgUser: (userId: string) =>
    api.delete(`/auth/org/users/${userId}`),

  // Get user profile
  getUserProfile: () => api.get('/auth/profile'),

  // Update profile
  updateProfile: (data: any) => api.put('/auth/profile', data),

  // Get integrations
  getIntegrations: () => api.get('/auth/integrations'),

  // Disconnect integration
  disconnectIntegration: (integrationId: string) =>
    api.put(`/auth/integrations/${integrationId}/disconnect`),
}

export default api
