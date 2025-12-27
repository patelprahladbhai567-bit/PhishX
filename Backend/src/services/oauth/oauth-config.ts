import { GoogleAuthConfig } from './google-oauth.service'
import { MicrosoftAuthConfig } from './microsoft-oauth.service'

/**
 * Centralized OAuth configuration
 * Imported by controllers to avoid duplication
 */
export const getGoogleOAuthConfig = (): GoogleAuthConfig => ({
  clientId: process.env.GOOGLE_CLIENT_ID || '',
  clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  redirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:8000/auth/google/callback',
})

export const getMicrosoftOAuthConfig = (): MicrosoftAuthConfig => ({
  clientId: process.env.MICROSOFT_CLIENT_ID || '',
  clientSecret: process.env.MICROSOFT_CLIENT_SECRET || '',
  redirectUri: process.env.MICROSOFT_REDIRECT_URI || 'http://localhost:8000/auth/outlook/callback',
  tenantId: process.env.MICROSOFT_TENANT_ID || 'common',
})
