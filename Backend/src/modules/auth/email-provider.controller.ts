import { Request, Response } from '../../types/express'
import { AuthenticatedRequest } from '../../types/express'
import { GoogleOAuthService } from '../../services/oauth/google-oauth.service'
import { MicrosoftOAuthService } from '../../services/oauth/microsoft-oauth.service'
import { getGoogleOAuthConfig, getMicrosoftOAuthConfig } from '../../services/oauth/oauth-config'
import { integrationService } from '../../services/integration.service'
import { v4 as uuidv4 } from 'uuid'

// Initialize OAuth services with shared config
const googleOAuth = new GoogleOAuthService(getGoogleOAuthConfig())
const microsoftOAuth = new MicrosoftOAuthService(getMicrosoftOAuthConfig())

/**
 * Initiate Google OAuth flow
 */
export async function initiateGoogleOAuth(req: AuthenticatedRequest, res: Response) {
  try {
    const user = req.user
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized' })
    }

    // Create state token for CSRF protection
    const state = Buffer.from(JSON.stringify({ userId: user.userId, orgId: user.orgId, type: 'google' })).toString('base64')

    // Generate authorization URL
    const authUrl = googleOAuth.getAuthorizationUrl(state)

    res.json({
      authUrl,
      state,
    })
  } catch (error) {
    res.status(500).json({
      error: 'Failed to initiate Google OAuth',
      details: error instanceof Error ? error.message : 'Unknown error',
    })
  }
}

/**
 * Google OAuth callback
 */
export async function googleOAuthCallback(req: Request, res: Response) {
  try {
    const { code, state } = req.query

    if (!code || !state) {
      const redirectUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/oauth-error?provider=gmail&error=${encodeURIComponent('Missing authorization code or state')}`
      return res.redirect(redirectUrl)
    }

    // Verify state token
    let stateData: { userId: string; orgId: string; type: string }
    try {
      const decodedState = Buffer.from(state as string, 'base64').toString()
      console.log(`Google OAuth state decoded: ${decodedState}`)
      stateData = JSON.parse(decodedState)
    } catch (err) {
      console.error('Failed to parse Google OAuth state:', err)
      const redirectUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/oauth-error?provider=gmail&error=${encodeURIComponent('Failed to parse authorization state')}`
      return res.redirect(redirectUrl)
    }

    // Accept both 'google' and 'gmail' as valid types (unified flow uses 'gmail')
    if (stateData.type !== 'google' && stateData.type !== 'gmail') {
      console.error(`Invalid state type: expected 'google' or 'gmail', got: '${stateData.type}'`)
      const redirectUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/oauth-error?provider=gmail&error=${encodeURIComponent('Invalid authorization state type')}`
      return res.redirect(redirectUrl)
    }

    // Exchange code for tokens
    const tokenResponse = await googleOAuth.exchangeCodeForToken(code as string)

    // Get user info
    const userInfo = await googleOAuth.getUserInfo(tokenResponse.access_token)

    // Store integration
    const integration = await integrationService.upsertIntegration({
      userId: stateData.userId,
      orgId: stateData.orgId,
      provider: 'gmail',
      providerUserId: userInfo.id,
      email: userInfo.email,
      accessToken: tokenResponse.access_token,
      refreshToken: tokenResponse.refresh_token,
      tokenExpiresAt: new Date(Date.now() + tokenResponse.expires_in * 1000),
    })

    // Update user connected status
    await integrationService.updateUserConnectedStatus(stateData.userId)

    // Redirect to frontend with success
    const redirectUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/oauth-success?provider=gmail&integrationId=${integration.id}`

    res.redirect(redirectUrl)
  } catch (error) {
    console.error('Google OAuth callback error:', error)

    const redirectUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/oauth-error?provider=gmail&error=${error instanceof Error ? encodeURIComponent(error.message) : 'Unknown error'}`

    res.redirect(redirectUrl)
  }
}

/**
 * Initiate Microsoft/Outlook OAuth flow
 */
export async function initiateMicrosoftOAuth(req: AuthenticatedRequest, res: Response) {
  try {
    const user = req.user
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized' })
    }

    // Create state token for CSRF protection
    const state = Buffer.from(JSON.stringify({ userId: user.userId, orgId: user.orgId, type: 'outlook' })).toString('base64')

    // Generate authorization URL
    const authUrl = microsoftOAuth.getAuthorizationUrl(state)

    res.json({
      authUrl,
      state,
    })
  } catch (error) {
    res.status(500).json({
      error: 'Failed to initiate Microsoft OAuth',
      details: error instanceof Error ? error.message : 'Unknown error',
    })
  }
}

/**
 * Microsoft/Outlook OAuth callback
 */
export async function microsoftOAuthCallback(req: Request, res: Response) {
  try {
    const { code, state, error: oauthError } = req.query

    if (oauthError) {
      const redirectUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/oauth-error?provider=outlook&error=${encodeURIComponent(oauthError as string)}`
      return res.redirect(redirectUrl)
    }

    if (!code || !state) {
      return res.status(400).json({ error: 'Missing code or state' })
    }

    // Verify state token
    let stateData: { userId: string; orgId: string; type: string }
    try {
      const decodedState = Buffer.from(state as string, 'base64').toString()
      console.log(`Microsoft OAuth state decoded: ${decodedState}`)
      stateData = JSON.parse(decodedState)
    } catch (err) {
      console.error('Failed to parse Microsoft OAuth state:', err)
      const redirectUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/oauth-error?provider=outlook&error=${encodeURIComponent('Failed to parse authorization state')}`
      return res.redirect(redirectUrl)
    }

    // Accept both 'outlook' and 'microsoft' as valid types (unified flow uses 'outlook')
    if (stateData.type !== 'outlook' && stateData.type !== 'microsoft') {
      console.error(`Invalid Microsoft state type: expected 'outlook' or 'microsoft', got: '${stateData.type}'`)
      const redirectUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/oauth-error?provider=outlook&error=${encodeURIComponent('Invalid authorization state type')}`
      return res.redirect(redirectUrl)
    }

    // Exchange code for tokens
    const tokenResponse = await microsoftOAuth.exchangeCodeForToken(code as string)

    // Get user info
    const userInfo = await microsoftOAuth.getUserInfo(tokenResponse.access_token)

    // Store integration
    const integration = await integrationService.upsertIntegration({
      userId: stateData.userId,
      orgId: stateData.orgId,
      provider: 'outlook',
      providerUserId: userInfo.id,
      email: userInfo.mail,
      accessToken: tokenResponse.access_token,
      refreshToken: tokenResponse.refresh_token,
      tokenExpiresAt: new Date(Date.now() + tokenResponse.expires_in * 1000),
    })

    // Update user connected status
    await integrationService.updateUserConnectedStatus(stateData.userId)

    // Redirect to frontend with success
    const redirectUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/oauth-success?provider=outlook&integrationId=${integration.id}`

    res.redirect(redirectUrl)
  } catch (error) {
    console.error('Microsoft OAuth callback error:', error)

    const redirectUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/oauth-error?provider=outlook&error=${error instanceof Error ? encodeURIComponent(error.message) : 'Unknown error'}`

    res.redirect(redirectUrl)
  }
}

/**
 * Get user integrations
 */
export async function getUserIntegrations(req: AuthenticatedRequest, res: Response) {
  try {
    const user = req.user
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized' })
    }

    const integrations = await integrationService.getUserIntegrations(user.userId)

    res.json({
      integrations: integrations.map((i: any) => ({
        id: i.id,
        provider: i.provider,
        email: i.email,
        isActive: i.isActive,
        createdAt: i.createdAt,
      })),
    })
  } catch (error) {
    res.status(500).json({
      error: 'Failed to get integrations',
      details: error instanceof Error ? error.message : 'Unknown error',
    })
  }
}

/**
 * Disconnect integration
 */
export async function disconnectIntegration(req: AuthenticatedRequest, res: Response) {
  try {
    const user = req.user
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized' })
    }

    const { integrationId } = req.params

    // Verify user owns this integration
    const integration = await integrationService.getIntegration(integrationId)
    if (!integration || integration.userId !== user.userId) {
      return res.status(403).json({ error: 'Forbidden' })
    }

    // Deactivate integration
    await integrationService.deactivateIntegration(integrationId)

    // Update user connected status
    await integrationService.updateUserConnectedStatus(user.userId)

    res.json({
      success: true,
      message: 'Integration disconnected',
    })
  } catch (error) {
    res.status(500).json({
      error: 'Failed to disconnect integration',
      details: error instanceof Error ? error.message : 'Unknown error',
    })
  }
}
