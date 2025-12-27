import { prisma } from '../database/prisma';
import crypto from 'crypto';
import { sendOTPEmail } from './email.service';

const OTP_LENGTH = 6;
const OTP_EXPIRY_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;

export interface OTPSession {
  email: string;
  otp: string;
  expiresAt: Date;
  attempts: number;
  createdAt: Date;
}

// Store OTP sessions in memory (in production, use Redis)
const otpSessions = new Map<string, OTPSession>();

/**
 * Generate a 6-digit OTP
 */
function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Send OTP to email
 */
export async function sendOTP(email: string): Promise<{
  sessionId: string;
  message: string;
  expiresIn: number;
}> {
  try {
    // Check if user exists and is an ADMIN
    const user = await prisma.user.findFirst({
      where: {
        email,
        role: 'ADMIN'
      },
      include: {
        org: true
      }
    });

    if (!user) {
      throw new Error('Admin user not found');
    }

    // Generate OTP
    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
    const sessionId = crypto.randomBytes(16).toString('hex');

    // Store OTP session
    otpSessions.set(sessionId, {
      email,
      otp,
      expiresAt,
      attempts: 0,
      createdAt: new Date()
    });

    // Send OTP email
    await sendOTPEmail(email, otp, user.name || 'Admin', user.org.name);

    console.log(`✅ OTP sent to ${email} | Session: ${sessionId}`);

    return {
      sessionId,
      message: `OTP sent to ${email}. Valid for ${OTP_EXPIRY_MINUTES} minutes.`,
      expiresIn: OTP_EXPIRY_MINUTES * 60
    };
  } catch (err: any) {
    console.error('❌ Error sending OTP:', err.message);
    throw err;
  }
}

/**
 * Verify OTP
 */
export async function verifyOTP(
  sessionId: string,
  otpCode: string
): Promise<{
  valid: boolean;
  email?: string;
  remaining_attempts?: number;
  message: string;
}> {
  try {
    const session = otpSessions.get(sessionId);

    if (!session) {
      return {
        valid: false,
        message: 'Invalid or expired session. Please request a new OTP.'
      };
    }

    // Check expiry
    if (new Date() > session.expiresAt) {
      otpSessions.delete(sessionId);
      return {
        valid: false,
        message: 'OTP has expired. Please request a new one.'
      };
    }

    // Check attempts
    if (session.attempts >= MAX_OTP_ATTEMPTS) {
      otpSessions.delete(sessionId);
      return {
        valid: false,
        message: `Maximum attempts exceeded. Please request a new OTP.`
      };
    }

    // Verify OTP
    if (otpCode.trim() === session.otp) {
      console.log(`✅ OTP verified successfully for ${session.email}`);
      return {
        valid: true,
        email: session.email,
        message: 'OTP verified successfully. Please set your password.'
      };
    }

    // Increment attempts
    session.attempts++;
    const remainingAttempts = MAX_OTP_ATTEMPTS - session.attempts;

    if (remainingAttempts === 0) {
      otpSessions.delete(sessionId);
      return {
        valid: false,
        remaining_attempts: 0,
        message: 'Maximum attempts exceeded. Please request a new OTP.'
      };
    }

    return {
      valid: false,
      remaining_attempts: remainingAttempts,
      message: `Invalid OTP. ${remainingAttempts} attempt(s) remaining.`
    };
  } catch (err: any) {
    console.error('❌ Error verifying OTP:', err.message);
    throw err;
  }
}

/**
 * Get OTP session details (for testing)
 */
export function getOTPSession(sessionId: string): OTPSession | null {
  return otpSessions.get(sessionId) || null;
}

/**
 * Clear expired OTP sessions
 */
export function cleanupExpiredOTPs(): void {
  const now = new Date();
  let cleaned = 0;

  for (const [sessionId, session] of otpSessions.entries()) {
    if (now > session.expiresAt) {
      otpSessions.delete(sessionId);
      cleaned++;
    }
  }

  if (cleaned > 0) {
    console.log(`🧹 Cleaned up ${cleaned} expired OTP session(s)`);
  }
}

/**
 * Clear specific OTP session
 */
export function clearOTPSession(sessionId: string): void {
  otpSessions.delete(sessionId);
}

// Run cleanup every 5 minutes
setInterval(cleanupExpiredOTPs, 5 * 60 * 1000);
