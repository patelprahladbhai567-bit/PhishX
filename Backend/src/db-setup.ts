#!/usr/bin/env node
/**
 * DATABASE SETUP SCRIPT FOR PHISHX
 * 
 * This script sets up the entire database for PhishX including:
 * 1. Running Prisma migrations
 * 2. Creating PhishX Admin organization
 * 3. Creating default super admin user
 * 4. Setting up initial configuration
 * 
 * Usage: npm run db:setup
 *        or: npx ts-node src/db-setup.ts
 */

import { prisma } from './database/prisma'
import bcrypt from 'bcryptjs'

// Color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  red: '\x1b[31m'
}

const log = {
  header: (text: string) => console.log(`\n${colors.cyan}${colors.bright}═══════════════════════════════════════${colors.reset}`),
  title: (text: string) => console.log(`${colors.bright}${colors.cyan}▶ ${text}${colors.reset}`),
  success: (text: string) => console.log(`${colors.green}✅ ${text}${colors.reset}`),
  error: (text: string) => console.log(`${colors.red}❌ ${text}${colors.reset}`),
  warning: (text: string) => console.log(`${colors.yellow}⚠️  ${text}${colors.reset}`),
  info: (text: string) => console.log(`${colors.blue}ℹ️  ${text}${colors.reset}`),
  step: (num: number, text: string) => console.log(`\n${colors.bright}${colors.blue}[${num}] ${text}${colors.reset}`),
  data: (text: string) => console.log(`${colors.cyan}    ${text}${colors.reset}`),
  divider: () => console.log(`${colors.blue}───────────────────────────────────────${colors.reset}\n`)
}

interface SetupConfig {
  adminOrgName: string
  superAdminEmail: string
  superAdminPassword: string
  superAdminName: string
}

const DEFAULT_CONFIG: SetupConfig = {
  adminOrgName: 'PhishX Admin',
  superAdminEmail: 'susanpatel123@gmail.com',
  superAdminPassword: 'Prim@l4796',
  superAdminName: 'Susan Patel'
}

async function setupDatabase() {
  try {
    log.header('')
    console.log(`${colors.bright}${colors.cyan}          PHISHX DATABASE SETUP${colors.reset}`)
    log.header('')

    // Step 1: Check database connection
    log.step(1, 'Checking database connection...')
    try {
      await prisma.$queryRaw`SELECT 1`
      log.success('Database connection successful')
    } catch (err) {
      log.error('Failed to connect to database')
      log.error('Make sure PostgreSQL is running and DATABASE_URL is set in .env')
      throw err
    }

    // Step 2: Run Prisma migrations
    log.step(2, 'Running Prisma migrations...')
    console.log('   (This may take a moment...)')
    try {
      const { execSync } = require('child_process')
      execSync('npx prisma migrate deploy', { stdio: 'inherit' })
      log.success('Migrations completed successfully')
    } catch (err: any) {
      log.warning('Migrations encountered an issue (may already be up to date)')
      console.log('   Continuing with setup...')
    }

    // Step 3: Create PhishX Admin organization
    log.step(3, 'Setting up PhishX Admin organization...')
    let adminOrg = await prisma.organization.findFirst({
      where: { name: DEFAULT_CONFIG.adminOrgName }
    })

    if (adminOrg) {
      log.info(`Organization already exists: ${adminOrg.id}`)
    } else {
      adminOrg = await prisma.organization.create({
        data: {
          name: DEFAULT_CONFIG.adminOrgName,
          status: 'ACTIVE',
          email: DEFAULT_CONFIG.superAdminEmail,
          description: 'System administration organization for PhishX'
        }
      })
      log.success(`Organization created: ${adminOrg.name}`)
      log.data(`ID: ${adminOrg.id}`)
    }

    // Step 4: Create or update super admin user
    log.step(4, 'Setting up Super Admin user...')
    const passwordHash = await bcrypt.hash(DEFAULT_CONFIG.superAdminPassword, 10)

    let superAdmin = await prisma.user.findUnique({
      where: { email: DEFAULT_CONFIG.superAdminEmail }
    })

    if (superAdmin) {
      log.info('Super admin user already exists')
      log.info('Updating credentials...')
      superAdmin = await prisma.user.update({
        where: { email: DEFAULT_CONFIG.superAdminEmail },
        data: {
          name: DEFAULT_CONFIG.superAdminName,
          passwordHash,
          role: 'SUPER_ADMIN',
          status: 'ACTIVE',
          orgId: adminOrg.id
        }
      })
      log.success('Super admin credentials updated')
    } else {
      superAdmin = await prisma.user.create({
        data: {
          email: DEFAULT_CONFIG.superAdminEmail,
          name: DEFAULT_CONFIG.superAdminName,
          passwordHash,
          role: 'SUPER_ADMIN',
          orgId: adminOrg.id,
          status: 'ACTIVE',
          connected: false
        }
      })
      log.success('Super admin user created')
    }
    log.data(`Email: ${superAdmin.email}`)
    log.data(`Name: ${superAdmin.name}`)
    log.data(`User ID: ${superAdmin.id}`)

    // Step 5: Display database statistics
    log.step(5, 'Database statistics...')
    const [
      orgCount,
      userCount,
      scanCount,
      integrationCount
    ] = await Promise.all([
      prisma.organization.count(),
      prisma.user.count(),
      prisma.emailScan.count(),
      prisma.integration.count()
    ])

    log.data(`Organizations: ${orgCount}`)
    log.data(`Users: ${userCount}`)
    log.data(`Email Scans: ${scanCount}`)
    log.data(`Integrations: ${integrationCount}`)

    // Step 6: Display login instructions
    log.step(6, 'Login instructions')
    log.divider()
    console.log(`${colors.bright}${colors.green}Super Admin Portal Access:${colors.reset}`)
    console.log(`${colors.cyan}URL:      ${colors.bright}http://localhost:3004/super-admin/login${colors.reset}`)
    console.log(`${colors.cyan}Email:    ${colors.bright}${DEFAULT_CONFIG.superAdminEmail}${colors.reset}`)
    console.log(`${colors.cyan}Password: ${colors.bright}${DEFAULT_CONFIG.superAdminPassword}${colors.reset}`)
    log.divider()

    console.log(`${colors.bright}${colors.green}Dashboard URLs:${colors.reset}`)
    console.log(`${colors.cyan}Super Admin:  ${colors.bright}http://localhost:3004/super-admin/dashboard${colors.reset}`)
    console.log(`${colors.cyan}API Docs:     ${colors.bright}http://localhost:4000/api-docs${colors.reset}`)
    log.divider()

    log.success('Database setup completed successfully!')
    console.log(`\n${colors.bright}Next steps:${colors.reset}`)
    console.log(`${colors.cyan}1. Start the backend: npm run dev${colors.reset}`)
    console.log(`${colors.cyan}2. Start the frontend: cd Frontend && npm run dev${colors.reset}`)
    console.log(`${colors.cyan}3. Navigate to the Super Admin Portal to login${colors.reset}`)
    console.log()

  } catch (error: any) {
    log.error(`Setup failed: ${error.message}`)
    if (error.code === 'P2002') {
      log.error('Constraint violation - data already exists')
    } else if (error.code === 'ECONNREFUSED') {
      log.error('Database connection refused - check PostgreSQL is running')
    }
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

// Run setup
setupDatabase()
