import { prisma } from '../database/prisma'
import jwt from 'jsonwebtoken'
import { v4 as uuidv4 } from 'uuid'

const MAGIC_SECRET = process.env.JWT_SECRET || 'dev-secret'
const MAGIC_LINK_EXPIRY = 15 * 60 * 1000 // 15 minutes

export interface MagicLinkPayload {
  jti: string
  orgId: string
  userId: string
  email: string
}

export async function generateMagicLink(
  userId: string,
  orgId: string,
  email: string
): Promise<{ token: string; link: string }> {
  const jti = uuidv4()

  const payload: MagicLinkPayload = {
    jti,
    orgId,
    userId,
    email,
  }

  // Generate JWT token
  const token = jwt.sign(payload, MAGIC_SECRET, {
    expiresIn: '15m',
  })

  // Store in database
  await prisma.magicLinkToken.create({
    data: {
      jti,
      orgId,
      userId,
      email,
      expiresAt: new Date(Date.now() + MAGIC_LINK_EXPIRY),
      used: false,
    },
  })

  // Generate link - Points to onboarding page
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000'
  const link = `${frontendUrl}/onboarding?token=${token}`

  return { token, link }
}

export async function verifyMagicLink(token: string): Promise<{ valid: boolean; payload?: MagicLinkPayload; error?: string }> {
  try {
    const payload = jwt.verify(token, MAGIC_SECRET) as MagicLinkPayload

    // Check in database
    const record = await prisma.magicLinkToken.findUnique({
      where: { jti: payload.jti },
    })

    if (!record) {
      return { valid: false, error: 'Token not found' }
    }

    if (record.used) {
      return { valid: false, error: 'Link already used' }
    }

    if (record.expiresAt < new Date()) {
      return { valid: false, error: 'Link expired' }
    }

    if (record.orgId !== payload.orgId || record.userId !== payload.userId || record.email !== payload.email) {
      return { valid: false, error: 'Token mismatch' }
    }

    return { valid: true, payload }
  } catch (error) {
    return { valid: false, error: 'Invalid token' }
  }
}

export async function useMagicLink(jti: string): Promise<void> {
  await prisma.magicLinkToken.update({
    where: { jti },
    data: { used: true },
  })
}
