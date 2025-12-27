import { prisma } from '../database/prisma'

export interface CreateIntegrationInput {
  userId: string
  orgId: string
  provider: 'gmail' | 'outlook' | 'imap'
  providerUserId?: string
  email?: string
  accessToken?: string
  refreshToken?: string
  tokenExpiresAt?: Date
}

export interface UpdateIntegrationInput {
  accessToken?: string
  refreshToken?: string
  tokenExpiresAt?: Date
  isActive?: boolean
  email?: string
}

export class IntegrationService {
  /**
   * Create or update integration
   */
  async upsertIntegration(input: CreateIntegrationInput) {
    const existingIntegration = await prisma.integration.findUnique({
      where: {
        userId_provider: {
          userId: input.userId,
          provider: input.provider,
        },
      },
    })

    if (existingIntegration) {
      return await prisma.integration.update({
        where: { id: existingIntegration.id },
        data: {
          providerUserId: input.providerUserId,
          email: input.email,
          accessToken: input.accessToken,
          refreshToken: input.refreshToken,
          tokenExpiresAt: input.tokenExpiresAt,
          isActive: true,
          updatedAt: new Date(),
        },
      })
    }

    return await prisma.integration.create({
      data: {
        userId: input.userId,
        orgId: input.orgId,
        provider: input.provider,
        providerUserId: input.providerUserId,
        email: input.email,
        accessToken: input.accessToken,
        refreshToken: input.refreshToken,
        tokenExpiresAt: input.tokenExpiresAt,
      },
    })
  }

  /**
   * Get integration by ID
   */
  async getIntegration(integrationId: string) {
    return await prisma.integration.findUnique({
      where: { id: integrationId },
    })
  }

  /**
   * Get user integrations
   */
  async getUserIntegrations(userId: string, provider?: string) {
    return await prisma.integration.findMany({
      where: {
        userId,
        ...(provider && { provider }),
      },
      orderBy: { createdAt: 'desc' },
    })
  }

  /**
   * Get org integrations
   */
  async getOrgIntegrations(orgId: string) {
    return await prisma.integration.findMany({
      where: { orgId },
      include: { user: { select: { email: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    })
  }

  /**
   * Update integration tokens
   */
  async updateIntegrationTokens(integrationId: string, input: UpdateIntegrationInput) {
    return await prisma.integration.update({
      where: { id: integrationId },
      data: {
        ...input,
        updatedAt: new Date(),
      },
    })
  }

  /**
   * Check if token needs refresh
   */
  isTokenExpired(expiresAt: Date | null): boolean {
    if (!expiresAt) return false
    // Refresh 5 minutes before expiration
    return new Date(expiresAt.getTime() - 5 * 60 * 1000) <= new Date()
  }

  /**
   * Get access token (refresh if needed)
   */
  async getValidAccessToken(
    integrationId: string,
    refreshFn: (refreshToken: string) => Promise<{ access_token: string; expires_in: number }>
  ): Promise<string> {
    const integration = await this.getIntegration(integrationId)

    if (!integration) {
      throw new Error('Integration not found')
    }

    if (!integration.refreshToken) {
      throw new Error('No refresh token available')
    }

    if (this.isTokenExpired(integration.tokenExpiresAt)) {
      // Token expired, refresh it
      const newTokens = await refreshFn(integration.refreshToken)

      await this.updateIntegrationTokens(integrationId, {
        accessToken: newTokens.access_token,
        tokenExpiresAt: new Date(Date.now() + newTokens.expires_in * 1000),
      })

      return newTokens.access_token
    }

    if (!integration.accessToken) {
      throw new Error('No access token available')
    }

    return integration.accessToken
  }

  /**
   * Deactivate integration
   */
  async deactivateIntegration(integrationId: string) {
    return await prisma.integration.update({
      where: { id: integrationId },
      data: { isActive: false },
    })
  }

  /**
   * Delete integration
   */
  async deleteIntegration(integrationId: string) {
    return await prisma.integration.delete({
      where: { id: integrationId },
    })
  }

  /**
   * Update user connected status based on integrations
   */
  async updateUserConnectedStatus(userId: string) {
    const activeIntegrations = await prisma.integration.findMany({
      where: {
        userId,
        isActive: true,
      },
    })

    const connected = activeIntegrations.length > 0

    return await prisma.user.update({
      where: { id: userId },
      data: { connected },
    })
  }
}

export const integrationService = new IntegrationService()
