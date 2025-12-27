import 'dotenv/config'
import express from "express"
import cors from "cors"
import helmet from "helmet"
import swaggerUi from "swagger-ui-express"

import authRoutes from "./modules/auth/auth.routes"
import scanningRoutes from "./modules/scanning/scanning.routes"
import adminRoutes from "./modules/admin/admin.routes"
import keywordRoutes from "./modules/admin/keyword.routes"
import orgAdminRoutes from "./modules/admin/org-admin.routes"
import virusTotalRoutes from "./modules/admin/virus-total.routes"
import { emailSyncWorker } from "./workers/email-sync.worker"

import { swaggerSpec } from "./config/swagger"

/**
 * Request logging middleware for audit trail
 */
function requestLoggingMiddleware(req: any, res: any, next: any) {
  const startTime = Date.now()
  if (req.path === '/' && req.method === 'GET') {
    return next()
  }
  res.on('finish', () => {
    const duration = Date.now() - startTime
    const logLevel = res.statusCode >= 400 ? 'WARN' : 'INFO'
    console.log(`[${logLevel}] ${req.method} ${req.path} - ${res.statusCode} (${duration}ms)`)
  })
  next()
}

/**
 * Rate limiting middleware
 */
class RateLimiter {
  private requests: Map<string, Array<number>> = new Map()
  private maxRequests: number
  private windowMs: number

  constructor(maxRequests: number = 100, windowMs: number = 60000) {
    this.maxRequests = maxRequests
    this.windowMs = windowMs
  }

  isAllowed(key: string): boolean {
    const now = Date.now()
    const userRequests = this.requests.get(key) || []
    const recentRequests = userRequests.filter(time => now - time < this.windowMs)
    if (recentRequests.length >= this.maxRequests) {
      return false
    }
    recentRequests.push(now)
    this.requests.set(key, recentRequests)
    return true
  }
}

/**
 * Validate required environment variables on startup
 */
function validateEnvironment(): void {
  const requiredVars = ['DATABASE_URL', 'JWT_SECRET', 'NODE_ENV']
  const recommendedVars = ['PUSHOVER_API_TOKEN', 'PUSHOVER_USER_KEY', 'PUSHOVER_EMAIL_RECIPIENT', 'SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD', 'FRONTEND_URL']
  
  console.log('\n🔐 === ENVIRONMENT VALIDATION ===')
  
  const missing = requiredVars.filter(v => !process.env[v])
  const incomplete = recommendedVars.filter(v => !process.env[v])
  
  if (missing.length > 0) {
    console.error('❌ CRITICAL: Missing required environment variables:')
    missing.forEach(v => console.error(`   • ${v}`))
    process.exit(1)
  }
  
  if (incomplete.length > 0) {
    console.warn('⚠️  WARNING: Missing recommended environment variables:')
    incomplete.forEach(v => console.warn(`   • ${v} (optional, features may be limited)`))
  }
  
  console.log('✅ Database URL: Configured')
  console.log(`✅ JWT Secret: ${process.env.JWT_SECRET?.substring(0, 10)}...`)
  console.log(`✅ Node Env: ${process.env.NODE_ENV}`)
  
  console.log('\n📢 === PUSHOVER & NOTIFICATION CONFIG ===')
  console.log(`${process.env.PUSHOVER_API_TOKEN ? '✅' : '❌'} PUSHOVER_API_TOKEN: ${process.env.PUSHOVER_API_TOKEN ? process.env.PUSHOVER_API_TOKEN.substring(0, 10) + '...' : 'NOT SET'}`)
  console.log(`${process.env.PUSHOVER_USER_KEY ? '✅' : '❌'} PUSHOVER_USER_KEY: ${process.env.PUSHOVER_USER_KEY ? process.env.PUSHOVER_USER_KEY.substring(0, 10) + '...' : 'NOT SET'}`)
  console.log(`${process.env.FRONTEND_URL ? '✅' : '⚠️ '} FRONTEND_URL: ${process.env.FRONTEND_URL || '(using default http://localhost:3000)'}`)
  console.log('\n')
  console.log(`${process.env.PUSHOVER_API_TOKEN ? '✅' : '⚠️ '} Pushover API Token: ${process.env.PUSHOVER_API_TOKEN ? 'SET' : 'NOT SET'}`)
  console.log(`${process.env.PUSHOVER_USER_KEY ? '✅' : '⚠️ '} Pushover User Key: ${process.env.PUSHOVER_USER_KEY ? 'SET' : 'NOT SET'}`)
  console.log(`${process.env.PUSHOVER_EMAIL_RECIPIENT ? '✅' : '⚠️ '} Pushover Email Recipient: ${process.env.PUSHOVER_EMAIL_RECIPIENT || 'NOT SET'}`)
  console.log(`${process.env.SMTP_USER ? '✅' : '⚠️ '} SMTP Configured: ${process.env.SMTP_USER ? 'YES' : 'NO'}`)
  console.log(`${process.env.FRONTEND_URL ? '✅' : '⚠️ '} Frontend URL: ${process.env.FRONTEND_URL || 'http://localhost:3000'}`)
  console.log('🔐 === END VALIDATION ===\n')
}

validateEnvironment()

const app = express()
const docsApp = express()

// ✅ SECURE CORS: Restrict to allowed origins
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:3002',
  process.env.FRONTEND_URL || 'http://localhost:3000'
].filter(Boolean)

console.log('📍 CORS Allowed Origins:', allowedOrigins)

// Apply middlewares
app.use(requestLoggingMiddleware)

// ✅ Security headers with Helmet
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      imgSrc: ["'self'", 'data:', 'https:', 'blob:'],
      connectSrc: ["'self'", 'https://api.virustotal.com', 'https://www.googleapis.com', 'https://graph.microsoft.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      frameSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"]
    }
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}))

console.log('✅ Security headers configured')
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (curl, Postman, mobile apps)
    if (!origin) return callback(null, true)
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true)
    } else {
      console.warn(`⚠️ CORS blocked request from origin: ${origin}`)
      callback(new Error(`CORS policy: ${origin} not allowed`))
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  maxAge: 3600
}))
app.use(express.json())

app.get("/",(_,res)=>{
  res.send("✅ Phishing Detection API Running")
})

app.use("/auth", authRoutes)
app.use("/scan", scanningRoutes)
app.use("/admin", adminRoutes)
app.use("/admin", keywordRoutes)
app.use("/admin", virusTotalRoutes)
app.use("/org-admin", orgAdminRoutes)

// Swagger UI on separate port
docsApp.use(cors())
docsApp.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'Phishing Detection API Documentation',
  swaggerOptions: {
    persistAuthorization: true,
    tagsSorter: 'alpha',
  }
}))

docsApp.get("/", (_,res)=>{
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Phishing Detection API - Documentation</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 40px; background: #f5f5f5; }
        .container { max-width: 900px; margin: 0 auto; background: white; padding: 40px; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
        h1 { color: #333; margin-top: 0; }
        .status { background: #e8f5e9; padding: 12px; border-radius: 4px; margin: 20px 0; border-left: 4px solid #4caf50; }
        .links { margin-top: 30px; }
        .link-item { margin: 10px 0; }
        a { color: #1976d2; text-decoration: none; font-weight: 500; }
        a:hover { text-decoration: underline; }
        .info { background: #e3f2fd; padding: 12px; border-radius: 4px; margin: 20px 0; border-left: 4px solid #2196f3; }
      </style>
    </head>
    <body>
      <div class="container">
        <h1>🔒 Phishing Detection API</h1>
        <p>Enterprise-grade phishing email detection and security scanning system.</p>
        
        <div class="status">
          <strong>✅ Status:</strong> API Documentation Server Running
        </div>

        <div class="info">
          <strong>📍 Servers:</strong><br>
          • API: <a href="http://localhost:8000" target="_blank">http://localhost:8000</a><br>
          • Docs: <a href="http://localhost:3000" target="_blank">http://localhost:3000</a>
        </div>

        <div class="links">
          <h2>📚 Documentation</h2>
          <div class="link-item">
            <strong>→ <a href="/api-docs">Swagger UI (Interactive API)</a></strong>
            <p>Explore all endpoints, test requests, and view real-time responses.</p>
          </div>
        </div>

        <div class="links">
          <h2>🚀 Quick Links</h2>
          <div class="link-item">
            <a href="http://localhost:8000/auth">Authentication Endpoints →</a>
          </div>
          <div class="link-item">
            <a href="http://localhost:8000/scan">Scanning Endpoints →</a>
          </div>
        </div>

        <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #eee; color: #666; font-size: 14px;">
          <p>Documentation Last Updated: ${new Date().toLocaleString()}</p>
          <p>API Version: 1.0.0</p>
        </div>
      </div>
    </body>
    </html>
  `)
})

// Start email sync worker
// Use distributed worker if WORKER_MODE=true, otherwise use simple worker

  emailSyncWorker.start()


// ============================================================================
// INITIALIZE ADMIN ORGANIZATION
// ============================================================================
async function initializeAdminOrganization() {
  try {
    const { prisma } = require('./database/prisma')
    
    // Check if PhishX Admin organization exists
    let adminOrg = await prisma.organization.findFirst({
      where: { name: 'PhishX Admin' }
    })

    if (!adminOrg) {
      console.log('🌱 Creating PhishX Admin organization on startup...')
      adminOrg = await prisma.organization.create({
        data: {
          name: 'PhishX Admin',
          status: 'ACTIVE'
        }
      })
      console.log(`✅ PhishX Admin organization created: ${adminOrg.id}`)
    } else {
      console.log(`✅ PhishX Admin organization already exists: ${adminOrg.id}`)
    }
  } catch (error) {
    console.error('⚠️  Error initializing admin organization:', error)
    // Don't exit, continue with server startup
  }
}

// ============================================================================
// SERVER STARTUP
// ============================================================================

const API_PORT = 8000
const DOCS_PORT = 4000

try {
  // Initialize admin org before starting server
  initializeAdminOrganization().then(() => {
    app.listen(API_PORT, () => {
      console.log(`\n✅ API Server running on http://localhost:${API_PORT}`)
      console.log(`✅ Email sync worker started (1-minute interval)`)
      console.log(`📊 Endpoints ready for requests\n`)
    })

    docsApp.listen(DOCS_PORT, () => {
      console.log(`📚 Swagger UI running on http://localhost:${DOCS_PORT}`)
      console.log(`📄 Documentation available at http://localhost:${DOCS_PORT}/api-docs\n`)
    })
  })
} catch (error) {
  console.error('❌ Failed to start server:', error instanceof Error ? error.message : error)
  process.exit(1)
}
