import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { Lock, Mail, ShieldAlert, Eye, EyeOff } from 'lucide-react';
import './Auth.css';

type AuthStep = 'email-password' | 'otp-verify' | 'forgot-password' | 'forgot-password-otp' | 'forgot-password-reset';

export const OrgAdminLogin: React.FC = () => {
  const navigate = useNavigate();
  const { initializeAuth } = useAuthStore();

  // State Management
  const [step, setStep] = useState<AuthStep>('email-password');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Step 1: Email & Password
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Step 2: OTP Verification
  const [sessionId, setSessionId] = useState('');
  const [otp, setOtp] = useState('');
  const [otpAttempts, setOtpAttempts] = useState(0);

  // Forgot Password: New Password
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Step 1: Verify email & password, then send OTP
  const handleLoginWithOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!email || !password) {
      setError('Email and password are required');
      return;
    }

    setLoading(true);

    try {
      const apiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
      const response = await fetch(`${apiUrl}/auth/2fa/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Invalid email or password');
        return;
      }

      // Email & password verified, OTP sent
      setSessionId(data.sessionId);
      setStep('otp-verify');
      setSuccessMessage(`✅ OTP sent to ${email}. Valid for 10 minutes.`);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to login');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP and login
  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!otp || otp.length !== 6) {
      setError('Please enter a valid 6-digit OTP');
      return;
    }

    setLoading(true);

    try {
       const apiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
       const response = await fetch(`${apiUrl}/auth/2fa/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, otp })
      });

      const data = await response.json();

      if (!response.ok) {
        setOtpAttempts(prev => prev + 1);
        setError(`Invalid OTP. ${data.remaining_attempts ? `${data.remaining_attempts} attempts remaining` : 'Please try again.'}`);
        setOtp('');
        return;
      }

      // OTP verified successfully
      if (data.token) {
        // Store token and user data in localStorage
        localStorage.setItem('token', data.token);
        localStorage.setItem('authToken', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        localStorage.setItem('userRole', data.user.role);

        setSuccessMessage('✅ 2FA verified! Login successful. Redirecting...');
        
        // Initialize auth state to update Zustand store
        initializeAuth();

        // Redirect to dashboard after brief delay
        setTimeout(() => {
          navigate('/dashboard', { replace: true });
        }, 800);
      } else {
        // Should not happen, but fallback error
        setError('Verification successful but login failed. Please try again.');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to verify OTP');
    } finally {
      setLoading(false);
    }
  };

  // Handle OTP input (numbers only)
  const handleOTPChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 6);
    setOtp(value);
  };

  // Forgot Password: Request OTP
  const handleForgotPasswordRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!email) {
      setError('Email is required');
      return;
    }

    setLoading(true);

    try {
      const apiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
      const response = await fetch(`${apiUrl}/auth/2fa/request-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Failed to send OTP');
        return;
      }

      setSessionId(data.sessionId);
      setStep('forgot-password-otp');
      setSuccessMessage(`✅ OTP sent to ${email}. Valid for 10 minutes.`);
      setOtp('');
      setOtpAttempts(0);
    } catch (err: any) {
      setError(err.message || 'Failed to request password reset');
    } finally {
      setLoading(false);
    }
  };

  // Forgot Password: Verify OTP first
  const handleForgotPasswordVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!otp || otp.length !== 6) {
      setError('Please enter a valid 6-digit OTP');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('http://localhost:8000/auth/2fa/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, otp })
      });

      const data = await response.json();

      if (!response.ok) {
        setOtpAttempts(prev => prev + 1);
        setError(`Invalid OTP. ${data.remaining_attempts ? `${data.remaining_attempts} attempts remaining` : 'Please try again.'}`);
        setOtp('');
        return;
      }

      // OTP verified, now show password reset form
      setSuccessMessage('✅ OTP verified! Now set your new password.');
      setStep('forgot-password-reset');
      // Keep otp value for the reset request
    } catch (err: any) {
      setError(err.message || 'Failed to verify OTP');
    } finally {
      setLoading(false);
    }
  };

  // Forgot Password: Reset password after OTP verified
  const handleForgotPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!newPassword || !confirmPassword) {
      setError('Both password fields are required');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    setLoading(true);

    try {
      const apiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
      const response = await fetch(`${apiUrl}/auth/reset-password-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          sessionId,
          otp, // Pass the OTP that was already verified
          newPassword,
          passwordConfirm: confirmPassword
        })
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Failed to reset password');
        return;
      }

      setSuccessMessage('✅ Password reset successfully! Redirecting to login...');
      setTimeout(() => {
        handleReset();
      }, 2000);
    } catch (err: any) {
      setError(err.message || 'Failed to reset password');
    } finally {
      setLoading(false);
    }
  };

  // Reset to email step
  const handleReset = () => {
    setStep('email-password');
    setEmail('');
    setPassword('');
    setSessionId('');
    setOtp('');
    setOtpAttempts(0);
    setError(null);
    setSuccessMessage(null);
  };

  return (
    <div className="auth-container org-admin-login">
      <div className="auth-background">
        <div className="glow-orb glow-orb-1"></div>
        <div className="glow-orb glow-orb-2"></div>
      </div>

      <div className="org-admin-sidebar">
        <div className="sidebar-content">
          <h2>🔐 Organization Admin</h2>
          <p>Two-Factor Authentication</p>

          <div className="org-admin-steps">
            <div className={`step ${step === 'email-password' ? 'active' : 'completed'}`}>
              <span>1</span>
              <p>Email & Password</p>
            </div>
            <div className="step-line"></div>
            <div className={`step ${step === 'otp-verify' ? 'active' : ''}`}>
              <span>2</span>
              <p>Verify OTP</p>
            </div>
          </div>

          <div className="security-info">
            <h3>🛡️ Security Features</h3>
            <ul>
              <li>✓ Account login verification</li>
              <li>✓ OTP-based 2FA</li>
              <li>✓ Prevent unauthorized access</li>
              <li>✓ Organization data safety</li>
              <li>✓ 5 attempts per OTP</li>
              <li>✓ 10 min expiry window</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="org-admin-card">
        <div className="auth-header">
          <div className="header-badge">🔐 ORG ADMIN LOGIN</div>
          <h1>Secure Access</h1>
          <p>Two-factor authentication for enhanced security</p>
        </div>

        {error && (
          <div className="alert alert-error">
            <span>⚠️ {error}</span>
            <button onClick={() => setError(null)} className="alert-close">✕</button>
          </div>
        )}

        {successMessage && (
          <div className="alert alert-success">
            <span>{successMessage}</span>
          </div>
        )}

        <form className="org-admin-form">
          {/* Step 1: Email & Password */}
          <div className={`form-section ${step === 'email-password' ? 'active' : 'hidden'}`}>
            <div className="section-header">
              <h2>Enter Your Credentials</h2>
              <p>Admin email and password</p>
            </div>

            <div className="form-group">
              <label htmlFor="email">Email Address *</label>
              <div className="input-wrapper">
                <Mail size={18} className="input-icon" />
                <input
                  id="email"
                  type="email"
                  placeholder="admin@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoFocus
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="password">Password *</label>
              <div className="input-wrapper">
                <Lock size={18} className="input-icon" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLoginWithOTP}
              disabled={loading || !email || !password}
              className="btn btn-primary btn-lg"
            >
              {loading ? 'Verifying credentials...' : '📧 Send Verification Code'}
            </button>

            <button
              type="button"
              onClick={() => {
                setStep('forgot-password');
                setPassword('');
                setEmail('');
                setError(null);
                setSuccessMessage(null);
              }}
              className="btn btn-secondary btn-lg"
              style={{ marginTop: '10px' }}
            >
              🔑 Forgot Password?
            </button>
          </div>

          {/* Step 2: OTP Verification */}
          <div className={`form-section ${step === 'otp-verify' ? 'active' : 'hidden'}`}>
            <div className="section-header">
              <h2>Verify Your Identity</h2>
              <p>Enter the 6-digit code sent to your email</p>
            </div>

            <div className="otp-verification-box">
              <ShieldAlert size={32} className="otp-icon" />
              <p className="otp-email">Code sent to <strong>{email}</strong></p>
              <p className="otp-expiry">Valid for 10 minutes</p>
            </div>

            <div className="form-group">
              <label htmlFor="otp">OTP Code *</label>
              <input
                id="otp"
                type="text"
                placeholder="000000"
                value={otp}
                onChange={handleOTPChange}
                maxLength={6}
                className="otp-input-large"
                autoFocus
                required
              />
            </div>

            {otpAttempts > 0 && otpAttempts < 5 && (
              <div className="otp-attempts-warning">
                ⚠️ {5 - otpAttempts} attempts remaining
              </div>
            )}

            <button
              type="button"
              onClick={handleVerifyOTP}
              disabled={loading || otp.length !== 6}
              className="btn btn-primary btn-lg"
            >
              {loading ? 'Verifying OTP...' : '✓ Verify & Login'}
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="btn btn-secondary"
            >
              ← Back
            </button>
          </div>

          {/* Step 3: Forgot Password - Request OTP */}
          <div className={`form-section ${step === 'forgot-password' ? 'active' : 'hidden'}`}>
            <div className="section-header">
              <h2>Reset Your Password</h2>
              <p>Enter your email to receive OTP</p>
            </div>

            <div className="form-group">
              <label htmlFor="forgot-email">Email Address *</label>
              <div className="input-wrapper">
                <Mail size={18} className="input-icon" />
                <input
                  id="forgot-email"
                  type="email"
                  placeholder="admin@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoFocus
                  required
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleForgotPasswordRequest}
              disabled={loading || !email}
              className="btn btn-primary btn-lg"
            >
              {loading ? 'Sending OTP...' : '📧 Send OTP'}
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="btn btn-secondary"
            >
              ← Back to Login
            </button>
          </div>

          {/* Step 3B: Forgot Password - Verify OTP */}
          <div className={`form-section ${step === 'forgot-password-otp' ? 'active' : 'hidden'}`}>
            <div className="section-header">
              <h2>Verify OTP</h2>
              <p>Enter the 6-digit code sent to your email</p>
            </div>

            <div className="otp-verification-box">
              <ShieldAlert size={32} className="otp-icon" />
              <p className="otp-email">OTP sent to <strong>{email}</strong></p>
              <p className="otp-expiry">Valid for 10 minutes</p>
            </div>

            <div className="form-group">
              <label htmlFor="forgot-otp">OTP Code *</label>
              <input
                id="forgot-otp"
                type="text"
                placeholder="000000"
                value={otp}
                onChange={handleOTPChange}
                maxLength={6}
                className="otp-input-large"
                autoFocus
                required
              />
            </div>

            {otpAttempts > 0 && otpAttempts < 5 && (
              <div className="otp-attempts-warning">
                ⚠️ {5 - otpAttempts} attempts remaining
              </div>
            )}

            <button
              type="button"
              onClick={handleForgotPasswordVerifyOTP}
              disabled={loading || otp.length !== 6}
              className="btn btn-primary btn-lg"
            >
              {loading ? 'Verifying OTP...' : '✓ Verify OTP'}
            </button>

            <button
              type="button"
              onClick={() => setStep('forgot-password')}
              className="btn btn-secondary"
            >
              ← Back
            </button>
          </div>

          {/* Step 3C: Forgot Password - Reset Password */}
          <div className={`form-section ${step === 'forgot-password-reset' ? 'active' : 'hidden'}`}>
            <div className="section-header">
              <h2>Create New Password</h2>
              <p>Set a new password for your account</p>
            </div>

            <div className="form-group">
              <label htmlFor="new-password">New Password *</label>
              <div className="input-wrapper">
                <Lock size={18} className="input-icon" />
                <input
                  id="new-password"
                  type={showNewPassword ? 'text' : 'password'}
                  placeholder="Min 8 chars"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                >
                  {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="confirm-password">Confirm Password *</label>
              <div className="input-wrapper">
                <Lock size={18} className="input-icon" />
                <input
                  id="confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleForgotPasswordReset}
              disabled={loading || !newPassword || !confirmPassword}
              className="btn btn-primary btn-lg"
            >
              {loading ? 'Resetting Password...' : '🔐 Reset Password'}
            </button>

            <button
              type="button"
              onClick={() => setStep('forgot-password-otp')}
              className="btn btn-secondary"
            >
              ← Back
            </button>
          </div>
        </form>

        <div className="auth-footer">
          <p>
            Don't have an account?{' '}
            <a href="/register" className="auth-link">
              Register here
            </a>
          </p>
        </div>
      </div>
    </div>
  );
};

export default OrgAdminLogin;
