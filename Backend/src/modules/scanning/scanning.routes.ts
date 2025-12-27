import express from 'express'
import { ScanningController } from './scanning.controller'
import { authAdmin } from '../../middlewares/auth'

const router = express.Router()

// All routes require authentication
router.use(authAdmin)

/**
 * @swagger
 * /scan/email:
 *   post:
 *     tags:
 *       - Scanning
 *     summary: Ingest and scan email
 *     description: Submit email for phishing detection analysis
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               from: { type: string, format: email }
 *               to: { type: string, format: email }
 *               subject: { type: string }
 *               body: { type: string }
 *               provider: { type: string, enum: ["gmail", "outlook", "imap"] }
 *               messageId: { type: string }
 *     responses:
 *       200:
 *         description: Email scanned successfully
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/EmailScan' }
 */
router.post('/email', ScanningController.ingestEmail)



/**
 * @swagger
 * /scan/lookup:
 *   get:
 *     tags:
 *       - Scanning
 *     summary: Lookup email scan by message ID
 *     description: Find scan results using provider and message ID (for Gmail add-on)
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: provider
 *         schema:
 *           type: string
 *           enum: ["gmail", "outlook", "imap"]
 *         required: true
 *       - in: query
 *         name: messageId
 *         schema:
 *           type: string
 *         required: true
 *     responses:
 *       200:
 *         description: Scan details found
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/EmailScan' }
 */
router.get('/lookup', ScanningController.lookupByMessage)

/**
 * @swagger
 * /scan/alerts:
 *   post:
 *     tags:
 *       - Alerts
 *     summary: Trigger manual alerts
 *     description: Send alerts to Slack, Jira, or webhook for a scan
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               scanId: { type: string }
 *               slackWebhookUrl: { type: string }
 *               jira:
 *                 type: object
 *                 properties:
 *                   projectKey: { type: string }
 *               webhookUrl: { type: string }
 *     responses:
 *       200:
 *         description: Alerts triggered
 */
router.post('/alerts', ScanningController.triggerAlerts)

/**
 * @swagger
 * /scan/create-alert:
 *   post:
 *     tags:
 *       - Alerts
 *     summary: Create alert for email scan
 *     description: |
 *       Create an alert for MEDIUM, HIGH, or CRITICAL risk emails. 
 *       Alerts trigger notifications to users and organization admins.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - scanId
 *               - riskLevel
 *             properties:
 *               scanId: 
 *                 type: string
 *                 description: ID of the email scan
 *               riskLevel: 
 *                 type: string
 *                 enum: ["MEDIUM", "HIGH", "CRITICAL"]
 *                 description: Risk level of the detected phishing email
 *     responses:
 *       201:
 *         description: Alert created successfully
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Alert' }
 *       400:
 *         description: Missing required fields
 *       401:
 *         description: Unauthorized - invalid token
 *       500:
 *         description: Server error
 */
router.post('/create-alert', ScanningController.createAlert)

/**
 * @swagger
 * /scan/alerts:
 *   get:
 *     tags:
 *       - Alerts
 *     summary: Get user alerts
 *     description: |
 *       Retrieve alerts for the authenticated user.
 *       Alerts are created for MEDIUM, HIGH, and CRITICAL risk emails.
 *       Use filters to narrow down results by risk level or status.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: riskLevel
 *         schema:
 *           type: string
 *           enum: ["MEDIUM", "HIGH", "CRITICAL"]
 *         description: Filter alerts by risk level
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: ["UNREAD", "READ", "DISMISSED"]
 *         description: Filter alerts by status
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *           minimum: 1
 *           maximum: 100
 *         description: Number of alerts to return
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *           default: 0
 *           minimum: 0
 *         description: Number of alerts to skip
 *     responses:
 *       200:
 *         description: Successfully retrieved alerts
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: 
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/Alert' }
 *                 total:
 *                   type: integer
 *                   description: Total number of alerts
 *                 limit:
 *                   type: integer
 *                 offset:
 *                   type: integer
 *       401:
 *         description: Unauthorized - invalid token
 *       500:
 *         description: Server error
 */
router.get('/alerts', ScanningController.getAlerts)

/**
 * @swagger
 * /scan/alerts/{alertId}:
 *   put:
 *     tags:
 *       - Alerts
 *     summary: Update alert status
 *     description: Mark alert as read, dismissed, or update status
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: alertId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               status:
 *                 type: string
 *                 enum: ["UNREAD", "READ", "DISMISSED"]
 *     responses:
 *       200:
 *         description: Alert updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data: { type: object }
 *       400:
 *         description: Invalid request
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.put('/alerts/:alertId', authAdmin, ScanningController.updateAlert)

/**
 * @swagger
 * /scan/results/{scanId}:
 *   get:
 *     tags:
 *       - Scanning
 *     summary: Get detailed scan results
 *     description: Retrieve full scan analysis and detection results
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: scanId
 *         schema:
 *           type: string
 *         required: true
 *     responses:
 *       200:
 *         description: Scan details
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/EmailScan' }
 */
router.get('/results/:scanId', ScanningController.getScanResults)

/**
 * @swagger
 * /scan/history:
 *   get:
 *     tags:
 *       - Scanning
 *     summary: Get scan history
 *     description: Paginated list of scans with filtering
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: riskLevel
 *         schema:
 *           type: string
 *           enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"]
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: ["PENDING", "PROCESSING", "COMPLETED", "FAILED"]
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *     responses:
 *       200:
 *         description: Scan history
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 scans:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/EmailScan' }
 *                 total: { type: integer }
 *                 page: { type: integer }
 */
router.get('/history', ScanningController.getScanHistory)

/**
 * @swagger
 * /scan/stats:
 *   get:
 *     tags:
 *       - Scanning
 *     summary: Get scanning statistics
 *     description: Dashboard statistics - total scans, risk distribution
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Statistics data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totalScans: { type: integer }
 *                 criticalCount: { type: integer }
 *                 highCount: { type: integer }
 *                 mediumCount: { type: integer }
 *                 lowCount: { type: integer }
 *                 averageRiskScore: { type: number }
 */
router.get('/stats', ScanningController.getScanStats)

// Note: Custom Rules endpoints are managed via /admin module for centralized organization-level control

/**
 * @swagger
 * /scan/test:
 *   post:
 *     tags:
 *       - Scanning
 *     summary: Test manual scan (Debug only)
 *     description: Trigger a test scan to verify Pushover notifications are working
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               from: { type: string, default: "test@example.com" }
 *               subject: { type: string, default: "Test Phishing Email" }
 *               body: { type: string, default: "Click here immediately to verify your account!" }
 *     responses:
 *       200:
 *         description: Test scan completed
 */
router.post('/test', ScanningController.testScan)

export default router

