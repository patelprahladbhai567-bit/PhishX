import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { Alert } from '../Common/Alert';
import { Spinner } from '../Common/Spinner';
import { Mail, Lock, ShieldAlert, Eye, EyeOff } from 'lucide-react';
import './Auth.css';

type AuthStep = 'email-password' | 'otp-entry' | 'password-setup';

export const Login2FAPage: React.FC = () => {
  const navigate = useNavigate();
  const { isLoading, error: storeError } = useAuthStore();

  const [step, setStep] = useState<AuthStep>('email-password');
  const [localError, setLocalError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Step 1: Email and Password
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Step 2: OTP
  const [sessionId, setSessionId] = useState('');
  const [otp, setOtp] = useState('');
  const [otpAttempts, setOtpAttempts] = useState(0);

  // Step 3: New Password
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState<'weak' | 'fair' | 'good' | 'strong'>('weak');

  const getPasswordStrength = (pwd: string): 'weak' | 'fair' | 'good' | 'strong' => {
    if (!pwd) return 'weak';
    let strength = 0;
    if (pwd.length >= 8) strength++;
    if (pwd.length >= 12) strength++;
    if (/[a-z]/.test(pwd)) strength++;
    if (/[A-Z]/.test(pwd)) strength++;
    if (/[0-9]/.test(pwd)) strength++;
    if (/[^A-Za-z0-9]/.test(pwd)) strength++;

    if (strength <= 2) return 'weak';
    if (strength <= 3) return 'fair';
    if (strength <= 4) return 'good';
    return 'strong';
  };

  const handleEmailPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSuccessMessage(null);

    if (!email || !password) {
      setLocalError('Email and password are required');
      return;
    }

    try {
      const response = await fetch('http://localhost:8000/auth/2fa/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (!response.ok) {
        setLocalError(data.error || 'Login failed');
        return;
      }

      setSessionId(data.sessionId);
      setSuccessMessage(data.message);
      setStep('otp-entry');
      setOtp('');
      setOtpAttempts(0);
    } catch (err: any) {
      setLocalError(err.message || 'Failed to authenticate');
    }
  };

  const handleOTPSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSuccessMessage(null);

    if (!otp || otp.length !== 6) {
      setLocalError('Please enter a valid 6-digit OTP');
      return;
    }

    try {
      const response = await fetch('http://localhost:8000/auth/2fa/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, otp })
      });

      const data = await response.json();

      if (!response.ok) {
        setOtpAttempts(prev => prev + 1);
        setLocalError(data.error || 'Invalid OTP');
        return;
      }

      if (data.token) {
        // User already has password set
        localStorage.setItem('token', data.token);
        setSuccessMessage('Login successful! Redirecting...');
        setTimeout(() => navigate('/dashboard'), 1500);
      } else {
        // Need to set password
        setSuccessMessage('OTP verified! Please set your password.');
        setStep('password-setup');
        setOtp('');
      }
    } catch (err: any) {
      setLocalError(err.message || 'Failed to verify OTP');
    }
  };

  const handlePasswordSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSuccessMessage(null);

    if (!newPassword || !confirmPassword) {
      setLocalError('Both password fields are required');
      return;
    }

    if (newPassword !== confirmPassword) {
      setLocalError('Passwords do not match');
      return;
    }

    if (newPassword.length < 8) {
      setLocalError('Password must be at least 8 characters');
      return;
    }

    try {
      const response = await fetch('http://localhost:8000/auth/2fa/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          otp,
          password: newPassword,
          passwordConfirm: confirmPassword
        })
      });

      const data = await response.json();

      if (!response.ok) {
        setLocalError(data.error || 'Failed to set password');
        return;
      }

      localStorage.setItem('token', data.token);
      setSuccessMessage('Password set successfully! Logging in...');
      setTimeout(() => navigate('/dashboard'), 1500);
    } catch (err: any) {
      setLocalError(err.message || 'Failed to set password');
    }
  };

  const handleOTPChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 6);
    setOtp(value);
  };

  return (
    <div className="auth-container login-2fa">
      <div className="auth-background">
        <div className="glow-orb glow-orb-1"></div>
        <div className="glow-orb glow-orb-2"></div>
      </div>

      <div className="login-2fa-sidebar">
        <div className="sidebar-2fa-content">
          <h2>🔐 Secure Login</h2>
          <p>Two-Factor Authentication</p>

          <div className="step-indicator">
            <div className={`step ${step === 'email-password' ? 'active' : 'completed'}`}>
              <span>1</span>
              <p>Email & Password</p>
            </div>
            <div className="step-line"></div>
            <div className={`step ${step === 'otp-entry' ? 'active' : step === 'password-setup' ? 'completed' : ''}`}>
              <span>2</span>
              <p>Verify OTP</p>
            </div>
            <div className="step-line"></div>
            <div className={`step ${step === 'password-setup' ? 'active' : ''}`}>
              <span>3</span>
              <p>Set Password</p>
            </div>
          </div>

          <div className="security-features">
            <h3>Security Benefits</h3>
            <ul>
              <li>✓ Email verification via OTP</li>
              <li>✓ Prevent unauthorized access</li>
              <li>✓ Secure password reset</li>
              <li>✓ Organization protection</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="auth-card login-2fa-card">
        <div className="auth-header">
          <div className="header-badge">🔐 2FA LOGIN</div>
          <h1>Secure Access</h1>
          <p>Two-factor authentication for enhanced security</p>
        </div>

        {(storeError || localError) && (
          <Alert type="error" message={storeError || localError || 'An error occurred'} />
        )}

        {successMessage && (
          <Alert type="success" message={successMessage} />
        )}

        {/* Step 1: Email & Password */}
        {step === 'email-password' && (
          <form onSubmit={handleEmailPasswordSubmit} className="auth-form">
            <div className="form-group">
              <label htmlFor="email">Email Address *</label>
              <div className="input-wrapper">
                <Mail size={18} />
                <input
                  id="email"
                  type="email"
                  placeholder="admin@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="password">Password *</label>
              <div className="input-wrapper">
                <Lock size={18} />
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
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={isLoading || !email || !password}
            >
              {isLoading ? <Spinner /> : '📧 Send Verification Code'}
            </button>
          </form>
        )}

        {/* Step 2: OTP Entry */}
        {step === 'otp-entry' && (
          <form onSubmit={handleOTPSubmit} className="auth-form">
            <div className="otp-info">
              <ShieldAlert size={32} color="#00ff00" />
              <p>A 6-digit code has been sent to <strong>{email}</strong></p>
              <p className="small">Code expires in 10 minutes</p>
            </div>

            <div className="form-group">
              <label htmlFor="otp">Enter OTP Code *</label>
              <input
                id="otp"
                type="text"
                placeholder="000000"
                value={otp}
                onChange={handleOTPChange}
                maxLength={6}
                className="otp-input"
                required
              />
            </div>

            {otpAttempts > 0 && otpAttempts < 3 && (
              <p className="warning-text">⚠️ {5 - otpAttempts} attempts remaining</p>
            )}

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={isLoading || otp.length !== 6}
            >
              {isLoading ? <Spinner /> : '✓ Verify Code'}
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setStep('email-password')}
            >
              ← Back
            </button>
          </form>
        )}

        {/* Step 3: Password Setup */}
        {step === 'password-setup' && (
          <form onSubmit={handlePasswordSetup} className="auth-form">
            <div className="password-setup-info">
              <p>Set a new password for your account</p>
            </div>

            <div className="form-group">
              <label htmlFor="newPassword">New Password *</label>
              <div className="input-wrapper">
                <Lock size={18} />
                <input
                  id="newPassword"
                  type={showNewPassword ? 'text' : 'password'}
                  placeholder="Min 8 chars, 1 uppercase, 1 number"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setPasswordStrength(getPasswordStrength(e.target.value));
                  }}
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

              {newPassword && (
                <div className="password-strength">
                  <div className="strength-bar">
                    <div className={`strength-fill strength-${passwordStrength}`}></div>
                  </div>
                  <span className={`strength-text strength-${passwordStrength}`}>
                    Strength: {passwordStrength === 'weak' && 'Weak'}
                    {passwordStrength === 'fair' && 'Fair'}
                    {passwordStrength === 'good' && 'Good'}
                    {passwordStrength === 'strong' && 'Strong'}
                  </span>
                </div>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="confirmPassword">Confirm Password *</label>
              <div className="input-wrapper">
                <Lock size={18} />
                <input
                  id="confirmPassword"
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
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={isLoading || !newPassword || !confirmPassword}
            >
              {isLoading ? <Spinner /> : '🔐 Set Password & Login'}
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setStep('otp-entry')}
            >
              ← Back to OTP
            </button>
          </form>
        )}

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
