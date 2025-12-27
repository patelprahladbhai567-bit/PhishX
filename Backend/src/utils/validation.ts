/**
 * ✅ SECURE: Input validation schemas using Zod
 * Prevents injection attacks, XSS, and invalid data
 */

import { z } from 'zod'

// Email validation
export const emailSchema = z
  .string('Email is required')
  .email('Invalid email format')
  .max(254, 'Email too long')
  .toLowerCase()
  .trim()

// Strong password validation (12+ chars, uppercase, lowercase, number, special char)
export const passwordSchema = z
  .string('Password is required')
  .min(12, 'Password must be at least 12 characters')
  .max(128, 'Password too long')
  .regex(/[A-Z]/, 'Must contain uppercase letter (A-Z)')
  .regex(/[a-z]/, 'Must contain lowercase letter (a-z)')
  .regex(/[0-9]/, 'Must contain number (0-9)')
  .regex(/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/, 'Must contain special character')

// URL validation
export const urlSchema = z
  .string('URL is required')
  .url('Invalid URL format')
  .refine(
    (url) => {
      try {
        new URL(url)
        return true
      } catch {
        return false
      }
    },
    { message: 'Invalid URL' }
  )

// Domain validation
export const domainSchema = z
  .string('Domain is required')
  .min(3, 'Domain too short')
  .max(255, 'Domain too long')
  .regex(/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i, 'Invalid domain format')
  .toLowerCase()
  .trim()

// Email scanning schema
export const scanEmailSchema = z.object({
  from: emailSchema,
  to: emailSchema,
  subject: z.string('Subject required').max(500, 'Subject too long'),
  body: z.string('Body required').max(50000, 'Body too long'),
  html: z.string('HTML required').max(50000, 'HTML too long').optional(),
  date: z.date().optional()
})

// Admin login schema
export const adminLoginSchema = z.object({
  email: emailSchema,
  password: z.string('Password required')
})

// Custom rule schema
export const createRuleSchema = z.object({
  type: z.enum(['DOMAIN', 'KEYWORD', 'REGEX']),
  pattern: z.string('Pattern required').min(1).max(1000),
  riskLevel: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']),
  description: z.string().optional()
})

// Organization update schema
export const updateOrgSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  domain: domainSchema.optional(),
  email: emailSchema.optional()
})

// Helper function to validate and return user-friendly errors
export function validateInput<T>(schema: z.Schema<T>, data: unknown): { data: T | null; error: string | null } {
  try {
    const result = schema.parse(data)
    return { data: result, error: null }
  } catch (error) {
    if (error instanceof z.ZodError) {
      const message = error.issues.map((e: any) => `${e.path.join('.')}: ${e.message}`).join('; ')
      return { data: null, error: message }
    }
    return { data: null, error: 'Validation failed' }
  }
}
