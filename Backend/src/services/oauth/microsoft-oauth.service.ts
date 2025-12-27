import axios from 'axios'
import { URLSearchParams } from 'url'

export interface MicrosoftAuthConfig {
  clientId: string
  clientSecret: string
  redirectUri: string
  tenantId?: string
}

export interface MicrosoftTokenResponse {
  access_token: string
  refresh_token?: string
  expires_in: number
  token_type: string
  scope: string
}

export interface MicrosoftUserInfo {
  id: string
  userPrincipalName: string
  displayName: string
  mail: string
}

export class MicrosoftOAuthService {
  private config: MicrosoftAuthConfig
  private authority: string

  constructor(config: MicrosoftAuthConfig) {
    this.config = config
    this.authority = `https://login.microsoftonline.com/${config.tenantId || 'common'}`
  }

  /**
   * Generate Microsoft OAuth authorization URL
   */
  getAuthorizationUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      response_type: 'code',
      scope: [
        'Mail.Read',
        'offline_access',
        'openid',
        'profile',
        'email',
      ].join(' '),
      response_mode: 'query',
      state: state,
      prompt: 'consent',
    })

    return `${this.authority}/oauth2/v2.0/authorize?${params.toString()}`
  }

  /**
   * Exchange authorization code for tokens
   */
  async exchangeCodeForToken(code: string): Promise<MicrosoftTokenResponse> {
    try {
      const response = await axios.post<MicrosoftTokenResponse>(
        `${this.authority}/oauth2/v2.0/token`,
        {
          client_id: this.config.clientId,
          client_secret: this.config.clientSecret,
          code: code,
          redirect_uri: this.config.redirectUri,
          grant_type: 'authorization_code',
          scope: 'Mail.Read offline_access openid profile email',
        }
      )
      return response.data
    } catch (error) {
      throw new Error(`Failed to exchange code for token: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshAccessToken(refreshToken: string): Promise<MicrosoftTokenResponse> {
    try {
      const response = await axios.post<MicrosoftTokenResponse>(
        `${this.authority}/oauth2/v2.0/token`,
        {
          client_id: this.config.clientId,
          client_secret: this.config.clientSecret,
          refresh_token: refreshToken,
          grant_type: 'refresh_token',
          scope: 'Mail.Read offline_access',
        }
      )
      return response.data
    } catch (error) {
      throw new Error(`Failed to refresh token: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  /**
   * Get user info from Microsoft Graph
   */
  async getUserInfo(accessToken: string): Promise<MicrosoftUserInfo> {
    try {
      const response = await axios.get<MicrosoftUserInfo>(
        'https://graph.microsoft.com/v1.0/me',
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      )
      return response.data
    } catch (error) {
      throw new Error(`Failed to get user info: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  /**
   * Revoke refresh token
   */
  async revokeToken(refreshToken: string): Promise<void> {
    try {
      await axios.post(
        `${this.authority}/oauth2/v2.0/token/revoke`,
        {
          client_id: this.config.clientId,
          client_secret: this.config.clientSecret,
          token: refreshToken,
        }
      )
    } catch (error) {
      throw new Error(`Failed to revoke token: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }
}
