import express from "express"
import {
  adminSignup,
  adminLogin,
  inviteUser,
  verifyMagicLink,
  resendInviteLink,
  listOrgUsers,
  updateOrgUser,
  removeOrgUser,
  updatePushoverKey,
  getOrgAnalyticsReport,
  requestOTP,
  verifyOTPCode,
  login2FA,
  resetPasswordWithOTP
} from "./auth.controller"
import {
  verifyEmailAddress,
  setPasswordAndPushover,
  connectEmailService,
  resendMagicLink,
} from "./magic-link.controller"
import {
  initiateGoogleOAuth,
  googleOAuthCallback,
  initiateMicrosoftOAuth,
  microsoftOAuthCallback,
  getUserIntegrations,
  disconnectIntegration,
} from "./email-provider.controller"
import {
  unifiedOnboarding,
  getOnboardingStatus,
  verifyOnboardingToken,
} from "./unified-onboarding.controller"
import { authAdmin, authOrgMember } from "../../middlewares/auth"

const router = express.Router()

/**
 * @swagger
 * /auth/admin/signup:
 *   post:
 *     tags:
 *       - Authentication
 *     summary: Register as admin (new organization)
 *     description: |
 *       Create a new admin account with a new organization.
 *       The authenticated user becomes the organization ADMIN.
 *       Password must be at least 8 characters long.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - name
 *               - password
 *               - orgName
 *             properties:
 *               email: 
 *                 type: string
 *                 format: email
 *                 description: Admin email address (must be unique)
 *               name: 
 *                 type: string
 *                 description: Admin full name
 *               password: 
 *                 type: string
 *                 minLength: 8
 *                 description: Account password (minimum 8 characters)
 *               orgName: 
 *                 type: string
 *                 description: Organization name (required)
 *               orgEmail: 
 *                 type: string
 *                 format: email
 *                 description: Organization email address (optional)
 *               phone: 
 *                 type: string
 *                 description: Organization phone number (optional)
 *               address: 
 *                 type: string
 *                 description: Organization address (optional)
 *               city: 
 *                 type: string
 *                 description: Organization city (optional)
 *               country: 
 *                 type: string
 *                 description: Organization country (optional)
 *               pushoverUserKey: 
 *                 type: string
 *                 description: Optional Pushover key for push notifications
 *     responses:
 *       200:
 *         description: Admin account created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 token:
 *                   type: string
 *                   description: JWT authentication token
 *                 user:
 *                   type: object
 *                   properties:
 *                     id: { type: string }
 *                     email: { type: string }
 *                     name: { type: string }
 *                     role: { type: string, example: "ADMIN" }
 *                     orgId: { type: string }
 *       400:
 *         description: Missing required fields or invalid email format
 *       409:
 *         description: Email already exists
 *       500:
 *         description: Server error during account creation
 */
router.post("/admin/signup", adminSignup)

/**
 * @swagger
 * /auth/admin/login:
 *   post:
 *     tags:
 *       - Authentication
 *     summary: Admin login
 *     description: |
 *       Authenticate as admin with email and password.
 *       Returns JWT token for subsequent authenticated requests.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email: 
 *                 type: string
 *                 format: email
 *                 description: Admin email address
 *               password: 
 *                 type: string
 *                 description: Account password
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 token:
 *                   type: string
 *                   description: JWT authentication token
 *                 user:
 *                   type: object
 *                   properties:
 *                     id: { type: string }
 *                     email: { type: string }
 *                     name: { type: string }
 *                     role: { type: string, example: "ADMIN" }
 *                     orgId: { type: string }
 *       401:
 *         description: Invalid credentials (email not found or password incorrect)
 *       500:
 *         description: Server error during authentication
 */
router.post("/admin/login", adminLogin)

/**
 * @swagger
 * /auth/2fa/request-otp:
 *   post:
 *     tags:
 *       - 2FA Authentication
 *     summary: Request OTP for 2FA login
 *     description: Send a 6-digit OTP to the admin user's email
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 description: Admin email address
 *     responses:
 *       200:
 *         description: OTP sent successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 sessionId: { type: string, description: "Session ID for OTP verification" }
 *                 message: { type: string }
 *                 expiresIn: { type: number, description: "OTP expiry in seconds" }
 *       400:
 *         description: Invalid email or user not found
 *       500:
 *         description: Server error
 */
router.post("/2fa/request-otp", requestOTP)

/**
 * @swagger
 * /auth/2fa/verify-otp:
 *   post:
 *     tags:
 *       - 2FA Authentication
 *     summary: Verify OTP and set password
 *     description: Verify the OTP code and optionally set a new password
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - sessionId
 *               - otp
 *             properties:
 *               sessionId:
 *                 type: string
 *                 description: Session ID from OTP request
 *               otp:
 *                 type: string
 *                 description: 6-digit OTP code
 *               password:
 *                 type: string
 *                 description: New password (optional)
 *               passwordConfirm:
 *                 type: string
 *                 description: Confirm password (required if password provided)
 *     responses:
 *       200:
 *         description: OTP verified successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 message: { type: string }
 *                 token: { type: string, description: "JWT token if password set" }
 *                 verified: { type: boolean }
 *       400:
 *         description: Invalid OTP or other validation errors
 *       500:
 *         description: Server error
 */
router.post("/2fa/verify-otp", verifyOTPCode)

/**
 * @swagger
 * /auth/2fa/login:
 *   post:
 *     tags:
 *       - 2FA Authentication
 *     summary: Login with 2FA (email + password)
 *     description: Authenticate with email and password, then send OTP
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Password verified, OTP sent
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 message: { type: string }
 *                 sessionId: { type: string }
 *                 expiresIn: { type: number }
 *       401:
 *         description: Invalid credentials
 *       500:
 *         description: Server error
 */
router.post("/2fa/login", login2FA)

/**
 * @swagger
 * /auth/invite-user:
 *   post:
 *     tags:
 *       - Authentication
 *     summary: Invite user to organization
 *     description: Send magic link invitation to user email
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               email: { type: string, format: email }
 *               name: { type: string }
 *     responses:
 *       200:
 *         description: Magic link sent to email
 */
router.post("/invite-user", authAdmin, inviteUser)

/**
 * @swagger
 * /auth/verify-magic-link:
 *   get:
 *     tags:
 *       - Authentication
 *     summary: Verify magic link token
 *     description: Validate magic link token before activation
 *     parameters:
 *       - in: query
 *         name: token
 *         schema: { type: string }
 *         required: true
 *     responses:
 *       200:
 *         description: Token is valid
 */
router.get("/verify-magic-link", verifyMagicLink)

/**
 * @swagger
 * /auth/verify-email:
 *   post:
 *     tags:
 *       - Onboarding (3-Step Flow)
 *     summary: "STEP 0: Verify Email Address"
 *     description: "User clicks magic link. Email verification only. Then proceeds to Step 1 (set password)."
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               token: { type: string, description: "Magic link token from email invitation" }
 *     responses:
 *       200:
 *         description: "Email verified - proceed to Step 1"
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 message: { type: string }
 *                 step: { type: integer, example: 0 }
 *                 nextStep: { type: string }
 *                 user: { type: object }
 */
router.post("/verify-email", verifyEmailAddress)

/**
 * @swagger
 * /auth/set-password:
 *   post:
 *     tags:
 *       - Onboarding (3-Step Flow)
 *     summary: "STEP 1: Set Password & Pushover Key"
 *     description: "After email verification, user sets password and optional Pushover key. Then proceeds to Step 2 (connect email service)."
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - token
 *               - password
 *             properties:
 *               token: { type: string, description: "Magic link token" }
 *               password: { type: string, minLength: 8, description: "User password (minimum 8 characters)" }
 *               pushoverUserKey: { type: string, description: "Optional Pushover key for notifications" }
 *     responses:
 *       200:
 *         description: "Password set - proceed to Step 2"
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 message: { type: string }
 *                 token: { type: string, description: "Temporary JWT for Step 2" }
 *                 step: { type: integer, example: 1 }
 *                 pushoverConfigured: { type: boolean }
 *                 nextStep: { type: string }
 */
router.post("/set-password", setPasswordAndPushover)

/**
 * @swagger
 * /auth/connect-email-service:
 *   post:
 *     tags:
 *       - Onboarding (3-Step Flow)
 *     summary: "STEP 2: Connect Email Service (Gmail/Outlook) - FINAL STEP"
 *     description: "After password setup, user connects Gmail or Outlook via OAuth. Gets FULL ACCESS after this."
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - token
 *               - provider
 *               - accessToken
 *               - email
 *             properties:
 *               token: { type: string, description: "Magic link token" }
 *               provider: { type: string, enum: ["gmail", "outlook", "imap"], description: "Email service provider" }
 *               accessToken: { type: string, description: "OAuth access token" }
 *               refreshToken: { type: string, description: "OAuth refresh token (optional)" }
 *               email: { type: string, format: email, description: "Provider email address" }
 *     responses:
 *       200:
 *         description: "✅ Email connected - FULL ACCESS GRANTED"
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 message: { type: string }
 *                 token: { type: string, description: "Final JWT with full access" }
 *                 step: { type: integer, example: 2 }
 *                 status: { type: string, enum: ["FULLY_CONNECTED"] }
 *                 integration: { type: object }
 *                 user: { type: object }
 *                 autoFeatures: { type: object }
 */
router.post("/connect-email-service", connectEmailService)

/**
 * @swagger
 * /auth/resend-magic-link:
 *   post:
 *     tags:
 *       - Authentication
 *     summary: Resend magic link
 *     description: Send new magic link to email
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               email: { type: string, format: email }
 *     responses:
 *       200:
 *         description: Magic link resent
 */
router.post("/resend-magic-link", resendMagicLink)

/**
 * @swagger
 * /auth/resend-invite-link:
 *   post:
 *     tags:
 *       - Authentication
 *     summary: Resend invitation link
 *     description: Admin resends invitation link to user
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               userId: { type: string }
 *     responses:
 *       200:
 *         description: Invitation resent
 */
router.post("/resend-invite-link", authAdmin, resendInviteLink)

/**
 * @swagger
 * /auth/org/users:
 *   get:
 *     tags:
 *       - Organization Management
 *     summary: List organization users
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of users
 */
router.get("/org/users", authOrgMember, listOrgUsers)

/**
 * @swagger
 * /auth/org/users/{userId}:
 *   put:
 *     tags:
 *       - Organization Management
 *     summary: Update user
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         schema: { type: string }
 *         required: true
 *     responses:
 *       200:
 *         description: User updated
 */
router.put("/org/users/:userId", authOrgMember, updateOrgUser)

/**
 * @swagger
 * /auth/org/users/{userId}:
 *   delete:
 *     tags:
 *       - Organization Management
 *     summary: Remove user
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         schema: { type: string }
 *         required: true
 *     responses:
 *       200:
 *         description: User removed
 */
router.delete("/org/users/:userId", authAdmin, removeOrgUser)

/**
 * @swagger
 * /auth/google/callback:
 *   get:
 *     tags:
 *       - OAuth (Email Providers)
 *     summary: Google OAuth callback
 *     parameters:
 *       - in: query
 *         name: code
 *         schema: { type: string }
 *       - in: query
 *         name: state
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: OAuth callback processed
 */
router.get("/google/callback", googleOAuthCallback)

/**
 * @swagger
 * /auth/google:
 *   post:
 *     tags:
 *       - OAuth (Email Providers)
 *     summary: Initiate Google OAuth
 *     responses:
 *       200:
 *         description: OAuth URL
 */
router.post("/google", initiateGoogleOAuth)

/**
 * @swagger
 * /auth/microsoft/callback:
 *   get:
 *     tags:
 *       - OAuth (Email Providers)
 *     summary: Microsoft OAuth callback
 *     parameters:
 *       - in: query
 *         name: code
 *         schema: { type: string }
 *       - in: query
 *         name: state
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: OAuth callback processed
 */
router.get("/microsoft/callback", microsoftOAuthCallback)

/**
 * @swagger
 * /auth/microsoft:
 *   post:
 *     tags:
 *       - OAuth (Email Providers)
 *     summary: Initiate Microsoft OAuth
 *     responses:
 *       200:
 *         description: OAuth URL
 */
router.post("/microsoft", initiateMicrosoftOAuth)

/**
 * @swagger
 * /auth/integrations:
 *   get:
 *     tags:
 *       - Email Integrations
 *     summary: Get user integrations
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of integrations
 */
router.get("/integrations", getUserIntegrations)

/**
 * @swagger
 * /auth/integrations/{integrationId}/disconnect:
 *   delete:
 *     tags:
 *       - Email Integrations
 *     summary: Disconnect email service
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: integrationId
 *         schema: { type: string }
 *         required: true
 *     responses:
 *       200:
 *         description: Integration disconnected
 */
router.delete("/integrations/:integrationId/disconnect", disconnectIntegration)

/**
 * @swagger
 * /auth/pushover-key:
 *   put:
 *     tags:
 *       - User Settings
 *     summary: Update Pushover user key
 *     description: |
 *       Update or add your Pushover user key for push notifications.
 *       Get your key from https://pushover.net
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - pushoverUserKey
 *             properties:
 *               pushoverUserKey:
 *                 type: string
 *                 description: Your Pushover user key (get from pushover.net)
 *     responses:
 *       200:
 *         description: Pushover key updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 message: { type: string }
 *                 data:
 *                   type: object
 *                   properties:
 *                     id: { type: string }
 *                     email: { type: string }
 *                     name: { type: string }
 *                     pushoverConfigured: { type: boolean }
 *       400:
 *         description: Pushover key is required
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.put("/pushover-key", authOrgMember, updatePushoverKey)

/**
 * @swagger
 * /auth/onboard:
 *   post:
 *     tags:
 *       - Onboarding (Unified Flow)
 *     summary: "UNIFIED ONBOARDING - Complete in one request"
 *     description: |
 *       Complete onboarding in a single request:
 *       1. Verify magic link token
 *       2. Set password (minimum 8 characters)
 *       3. Optional: Set Pushover key for notifications
 *       4. Select email provider (Gmail or Outlook)
 *       
 *       Returns OAuth URL for user to complete email provider authorization.
 *       After OAuth callback, user account is FULLY ACTIVATED.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - token
 *               - password
 *               - emailProvider
 *             properties:
 *               token: 
 *                 type: string
 *                 description: "Magic link token from email invitation"
 *               password: 
 *                 type: string
 *                 minLength: 8
 *                 description: "Account password (minimum 8 characters)"
 *               emailProvider: 
 *                 type: string
 *                 enum: ["gmail", "outlook"]
 *                 description: "Email provider to connect"
 *               pushoverUserKey: 
 *                 type: string
 *                 description: "Optional Pushover key for push notifications"
 *     responses:
 *       200:
 *         description: "Onboarding setup complete - OAuth URL provided"
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 message: { type: string }
 *                 step: { type: string, example: "oauth-redirect" }
 *                 user: { type: object }
 *                 oauth:
 *                   type: object
 *                   properties:
 *                     provider: { type: string }
 *                     authUrl: { type: string }
 *                     instructions: { type: string }
 *                 sessionToken: { type: string }
 *                 pushoverConfigured: { type: boolean }
 *       400:
 *         description: Missing fields or invalid input
 *       404:
 *         description: User not found
 *       500:
 *         description: Server error
 */
router.post("/onboard", unifiedOnboarding)

/**
 * @swagger
 * /auth/onboard/status:
 *   get:
 *     tags:
 *       - Onboarding (Unified Flow)
 *     summary: "Check user onboarding progress"
 *     description: |
 *       Get the current onboarding status of a user.
 *       Returns which step they're on and what's been completed.
 *     parameters:
 *       - in: query
 *         name: token
 *         schema: { type: string }
 *         required: true
 *         description: "Magic link token"
 *     responses:
 *       200:
 *         description: "Current onboarding status"
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 user: { type: object }
 *                 onboarding:
 *                   type: object
 *                   properties:
 *                     currentStep: { type: integer }
 *                     status: { type: string }
 *                     passwordSet: { type: boolean }
 *                     pushoverConfigured: { type: boolean }
 *                     emailConnected: { type: boolean }
 */
router.get("/onboard/status", getOnboardingStatus)

/**
 * @swagger
 * /auth/onboard/verify-token:
 *   post:
 *     tags:
 *       - Onboarding (Unified Flow)
 *     summary: "Verify onboarding token is valid"
 *     description: |
 *       Check if a magic link token is valid before showing the onboarding form.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - token
 *             properties:
 *               token: { type: string }
 *     responses:
 *       200:
 *         description: "Token validity status"
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 valid: { type: boolean }
 *                 user: { type: object }
 *                 error: { type: string }
 */
router.post("/onboard/verify-token", verifyOnboardingToken)

/**
 * @swagger
 * /auth/org/analytics:
 *   get:
 *     tags:
 *       - Organization Admin
 *     summary: "Get organization analytics report"
 *     description: |
 *       Retrieve comprehensive analytics report for the organization including:
 *       - User statistics (total, admins, users, active, inactive, connected)
 *       - Integration statistics
 *       - Pushover configuration status
 *       - User activation rate
 *       - Detailed user list with status
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: "Organization analytics report"
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 organization:
 *                   type: object
 *                   properties:
 *                     id: { type: string }
 *                     name: { type: string }
 *                     createdAt: { type: string, format: date-time }
 *                 summary:
 *                   type: object
 *                   properties:
 *                     totalUsers: { type: integer }
 *                     adminCount: { type: integer }
 *                     userCount: { type: integer }
 *                     activeUsers: { type: integer }
 *                     inactiveUsers: { type: integer }
 *                     connectedUsers: { type: integer }
 *                     pushoverConfiguredUsers: { type: integer }
 *                     activationRate: { type: string }
 *                     recentUsersLast7Days: { type: integer }
 *                 integrations:
 *                   type: object
 *                   properties:
 *                     total: { type: integer }
 *                     active: { type: integer }
 *                     byProvider: { type: object }
 */
router.get("/org/analytics", authOrgMember, getOrgAnalyticsReport)

/**
 * @swagger
 * /auth/reset-password-otp:
 *   post:
 *     tags:
 *       - Authentication
 *     summary: Reset password with OTP verification
 *     description: Reset admin password using OTP verification
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - sessionId
 *               - otp
 *               - newPassword
 *               - passwordConfirm
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               sessionId:
 *                 type: string
 *               otp:
 *                 type: string
 *               newPassword:
 *                 type: string
 *                 minLength: 8
 *               passwordConfirm:
 *                 type: string
 *                 minLength: 8
 *     responses:
 *       200:
 *         description: Password reset successfully
 *       400:
 *         description: Invalid OTP or validation error
 *       404:
 *         description: User not found
 */
router.post("/reset-password-otp", resetPasswordWithOTP)

export default router
