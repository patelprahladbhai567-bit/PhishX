import { Request, Response } from "../../types/express"
import { prisma } from "../../database/prisma"
import bcrypt from "bcrypt"
import { verifyMagicLink, useMagicLink } from "../../services/magic-link.service"
import { signToken } from "../../middlewares/auth"
import { GoogleOAuthService } from "../../services/oauth/google-oauth.service"
import { MicrosoftOAuthService } from "../../services/oauth/microsoft-oauth.service"
import { getGoogleOAuthConfig, getMicrosoftOAuthConfig } from "../../services/oauth/oauth-config"

// Initialize OAuth services with shared config
const googleOAuth = new GoogleOAuthService(getGoogleOAuthConfig())
const microsoftOAuth = new MicrosoftOAuthService(getMicrosoftOAuthConfig())

// ==========================
// UNIFIED ONBOARDING FLOW
// ==========================
/**
 * Complete onboarding in one step:
 * 1. Verify magic link token
 * 2. Set password
 * 3. Set Pushover key (optional)
 * 4. Select email provider and get OAuth URL
 * 
 * Frontend then redirects to OAuth URL
 */
export async function unifiedOnboarding(req: Request, res: Response) {
  const { token, password, pushoverUserKey, emailProvider } = req.body

  // Validate required fields
  if (!token || !password || !emailProvider) {
    return res.status(400).json({
      error: "Missing required fields",
      required: ["token", "password", "emailProvider"],
      optional: ["pushoverUserKey"]
    })
  }

  // Validate password strength
  if (password.length < 8) {
    return res.status(400).json({
      error: "Password must be at least 8 characters long"
    })
  }

  // Validate email provider
  const validProviders = ["gmail", "outlook"]
  if (!validProviders.includes(emailProvider.toLowerCase())) {
    return res.status(400).json({
      error: "Invalid email provider",
      validProviders: validProviders
    })
  }

  console.log(`\n🚀 === UNIFIED ONBOARDING FLOW ===`)
  console.log(`📧 Provider selected: ${emailProvider}`)
  console.log(`🔐 Verifying magic link...`)

  try {
    // Step 1: Verify magic link
    const result = await verifyMagicLink(token)

    if (!result.valid) {
      console.log(`❌ Invalid or expired magic link: ${result.error}`)
      return res.status(400).json({
        error: "Invalid or expired magic link",
        details: result.error,
        valid: false
      })
    }

    const payload = result.payload!
    console.log(`✅ Magic link verified for user: ${payload.userId}`)

    // Get user
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
    })

    if (!user) {
      console.log(`❌ User not found`)
      return res.status(404).json({ error: "User not found" })
    }

    console.log(`👤 User found: ${user.email}`)

    // Step 2: Hash and set password
    console.log(`🔑 Hashing password...`)
    const passwordHash = await bcrypt.hash(password, 10)

    // Step 3: Update user with password, status, and optional Pushover key
    const updateData: any = {
      passwordHash,
      status: 'ACTIVE', // Mark user as ACTIVE once they set password
    }

    if (pushoverUserKey) {
      updateData.pushoverUserKey = pushoverUserKey
      console.log(`📱 Pushover key configured: ${pushoverUserKey.substring(0, 10)}...`)
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: updateData,
    })

    console.log(`✅ Password set successfully`)
    console.log(`✅ User status updated to ACTIVE`)
    if (updatedUser.pushoverUserKey) {
      console.log(`📲 Pushover notifications enabled`)
    }

    // Step 4: Generate OAuth URL for selected provider
    console.log(`🔗 Generating OAuth URL for ${emailProvider}...`)

    const oauthState = Buffer.from(JSON.stringify({
      userId: user.id,
      orgId: user.orgId,
      type: emailProvider.toLowerCase(),
      token, // Pass token so OAuth callback can use it to mark email service as connected
    })).toString('base64')

    let oauthUrl: string

    if (emailProvider.toLowerCase() === 'gmail') {
      oauthUrl = googleOAuth.getAuthorizationUrl(oauthState)
      console.log(`✅ Gmail OAuth URL generated`)
    } else if (emailProvider.toLowerCase() === 'outlook') {
      oauthUrl = microsoftOAuth.getAuthorizationUrl(oauthState)
      console.log(`✅ Outlook OAuth URL generated`)
    } else {
      return res.status(400).json({ error: "Invalid provider" })
    }

    // Generate temporary session token (for optional use)
    const tempToken = signToken({
      userId: updatedUser.id,
      orgId: updatedUser.orgId,
      role: (updatedUser.role as "ADMIN" | "USER"),
    })

    console.log(`🎫 Session token generated`)
    console.log(`🚀 === ONBOARDING READY FOR OAUTH ===\n`)

    res.json({
      success: true,
      message: `Setup complete! Ready to connect ${emailProvider}. Redirect to OAuth URL.`,
      step: "oauth-redirect",
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        name: updatedUser.name,
        orgId: updatedUser.orgId,
      },
      oauth: {
        provider: emailProvider.toLowerCase(),
        authUrl: oauthUrl,
        state: oauthState,
        instructions: `User should click the OAuth button which will redirect to ${emailProvider} login. After OAuth approval, user will be automatically activated.`
      },
      sessionToken: tempToken,
      pushoverConfigured: !!updatedUser.pushoverUserKey,
      nextStep: `1. Redirect user to oauth.authUrl\n2. After OAuth callback, user will be FULLY ACTIVATED\n3. Email sync starts automatically`
    })
  } catch (error) {
    console.error(`❌ Onboarding error:`, error)
    return res.status(500).json({
      error: "Onboarding failed",
      details: error instanceof Error ? error.message : String(error)
    })
  }
}

// ==========================
// GET ONBOARDING STATUS
// ==========================
/**
 * Check the current onboarding status of a user
 * Used by frontend to determine what step the user is on
 */
export async function getOnboardingStatus(req: Request, res: Response) {
  const { token } = req.query

  if (!token) {
    return res.status(400).json({ error: "Magic link token required" })
  }

  try {
    console.log(`📋 Checking onboarding status...`)

    // Verify magic link
    const result = await verifyMagicLink(token as string)

    if (!result.valid) {
      return res.status(400).json({
        error: "Invalid or expired magic link",
        valid: false
      })
    }

    const payload = result.payload!
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        email: true,
        name: true,
        passwordHash: true,
        connected: true,
        pushoverUserKey: true,
        integrations: {
          select: {
            id: true,
            provider: true,
            email: true,
            isActive: true,
          }
        }
      }
    })

    if (!user) {
      return res.status(404).json({ error: "User not found" })
    }

    // Determine current step
    let currentStep = 0
    let status = "email-verified"

    if (user.passwordHash) {
      currentStep = 1
      status = "password-set"
    }

    if (user.connected && user.integrations.length > 0) {
      currentStep = 2
      status = "fully-connected"
    }

    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
      onboarding: {
        currentStep, // 0, 1, or 2
        status, // "email-verified", "password-set", or "fully-connected"
        passwordSet: !!user.passwordHash,
        pushoverConfigured: !!user.pushoverUserKey,
        emailConnected: user.connected,
        connectedProviders: user.integrations.map((i: any) => ({
          id: i.id,
          provider: i.provider,
          email: i.email,
          isActive: i.isActive,
        })),
      },
      nextAction: currentStep === 0 ? "Fill onboarding form" : 
                  currentStep === 1 ? "Connect email service via OAuth" :
                  "Onboarding complete"
    })
  } catch (error) {
    console.error(`❌ Status check error:`, error)
    return res.status(500).json({
      error: "Failed to get onboarding status",
      details: error instanceof Error ? error.message : String(error)
    })
  }
}

// ==========================
// VERIFY ONBOARDING TOKEN
// ==========================
/**
 * Simple endpoint to verify if a magic link token is valid
 * Useful for frontend button validation
 */
export async function verifyOnboardingToken(req: Request, res: Response) {
  const { token } = req.body

  if (!token) {
    return res.status(400).json({ error: "Token required" })
  }

  try {
    const result = await verifyMagicLink(token)

    if (!result.valid) {
      return res.json({
        valid: false,
        error: result.error
      })
    }

    const payload = result.payload!
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, email: true, name: true }
    })

    if (!user) {
      return res.json({
        valid: false,
        error: "User not found"
      })
    }

    res.json({
      valid: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name
      }
    })
  } catch (error) {
    res.json({
      valid: false,
      error: error instanceof Error ? error.message : "Invalid token"
    })
  }
}
