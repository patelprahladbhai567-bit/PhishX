import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuthStore } from '../../store/authStore';
import { Alert } from '../Common/Alert';
import { Spinner } from '../Common/Spinner';
import { User, Mail, Lock, Building2, Eye, EyeOff } from 'lucide-react';
import './Auth.css';

const registerSchema = z.object({
  fullName: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain uppercase letter')
    .regex(/[0-9]/, 'Password must contain a number'),
  confirmPassword: z.string(),
  organizationName: z.string().min(2, 'Organization name required'),
  organizationEmail: z.string().email('Invalid organization email').min(1, 'Organization email required'),
  phone: z.string().min(1, 'Phone number required'),
  address: z.string().min(1, 'Address required'),
  city: z.string().min(1, 'City required'),
  country: z.string().min(1, 'Country required'),
  agreeToTerms: z.boolean().refine((val) => val, 'You must agree to terms'),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

type RegisterFormData = z.infer<typeof registerSchema>;

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { register: registerUser, error, isLoading } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  });

  const password = watch('password');
  const passwordStrength = getPasswordStrength(password);

  const onSubmit = async (data: RegisterFormData) => {
    try {
      setLocalError(null);
      await registerUser(data);
      navigate('/dashboard');
    } catch (err: any) {
      // Detailed error handling
      const errorMsg = 
        err?.response?.data?.error || 
        err?.response?.data?.message ||
        err?.message || 
        'Registration failed. Please try again.';
      setLocalError(errorMsg);
    }
  };

  return (
    <div className="auth-container register">
      <div className="auth-background">
        <div className="glow-orb glow-orb-1"></div>
        <div className="glow-orb glow-orb-2"></div>
      </div>

      {/* Left Sidebar with Infrastructure */}
      <div className="register-sidebar">
        <div className="sidebar-content-register">
          <div className="infrastructure-visual">
            <div className="infra-header">
              <h2>🛡️ Enterprise Security</h2>
              <p>Protect your organization from phishing threats</p>
            </div>

            <div className="infra-diagram">
              {/* Cloud */}
              <div className="infra-item cloud">
                <div className="icon">☁️</div>
                <p>Cloud Integration</p>
              </div>

              {/* Email Servers */}
              <div className="infra-item email-server">
                <div className="icon">📧</div>
                <p>Email Gateway</p>
              </div>

              {/* Security Analysis */}
              <div className="infra-item analysis">
                <div className="icon">🔍</div>
                <p>AI Analysis</p>
              </div>

              {/* Database */}
              <div className="infra-item database">
                <div className="icon">💾</div>
                <p>Secure Database</p>
              </div>

              {/* Dashboard */}
              <div className="infra-item dashboard">
                <div className="icon">📊</div>
                <p>Live Dashboard</p>
              </div>

              {/* Connecting lines */}
              <svg className="infra-lines" viewBox="0 0 300 400" preserveAspectRatio="none">
                <line x1="150" y1="80" x2="80" y2="150" stroke="rgba(0,255,0,0.3)" strokeWidth="2" />
                <line x1="150" y1="80" x2="220" y2="150" stroke="rgba(0,255,0,0.3)" strokeWidth="2" />
                <line x1="80" y1="150" x2="150" y2="220" stroke="rgba(0,255,0,0.3)" strokeWidth="2" />
                <line x1="220" y1="150" x2="150" y2="220" stroke="rgba(0,255,0,0.3)" strokeWidth="2" />
                <line x1="150" y1="220" x2="100" y2="300" stroke="rgba(0,255,0,0.3)" strokeWidth="2" />
                <line x1="150" y1="220" x2="200" y2="300" stroke="rgba(0,255,0,0.3)" strokeWidth="2" />
              </svg>
            </div>

            <div className="infra-features">
              <div className="feature-item">
                <span className="feature-icon">✓</span>
                <span>Real-time scanning</span>
              </div>
              <div className="feature-item">
                <span className="feature-icon">✓</span>
                <span>Advanced detection</span>
              </div>
              <div className="feature-item">
                <span className="feature-icon">✓</span>
                <span>Instant alerts</span>
              </div>
              <div className="feature-item">
                <span className="feature-icon">✓</span>
                <span>Team collaboration</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="auth-card">
        <div className="auth-header">
          <div className="header-badge">🔐 REGISTER</div>
          <h1>Register Your Organization</h1>
          <p>Set up your account & protect your organization</p>
        </div>

        {(error || localError) && (
          <Alert type="error" message={error || localError || 'An error occurred'} />
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="auth-form">
          {/* Admin Information Section */}
          <div className="form-section">
            <h3 className="section-title">👤 Admin Information</h3>
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="fullName">Full Name *</label>
                <div className="input-wrapper">
                  <User size={18} />
                  <input
                    id="fullName"
                    type="text"
                    placeholder="John Doe"
                    required
                    {...register('fullName')}
                  />
                </div>
                {errors.fullName && <span className="error-text">{errors.fullName.message}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="email">Admin Email *</label>
                <div className="input-wrapper">
                  <Mail size={18} />
                  <input
                    id="email"
                    type="email"
                    placeholder="your@company.com"
                    required
                    {...register('email')}
                  />
                </div>
                {errors.email && <span className="error-text">{errors.email.message}</span>}
              </div>
            </div>
          </div>

          {/* Organization Information Section */}
          <div className="form-section">
            <h3 className="section-title">🏢 Organization Information</h3>
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="organizationName">Organization Name *</label>
                <div className="input-wrapper">
                  <Building2 size={18} />
                  <input
                    id="organizationName"
                    type="text"
                    placeholder="Your Company Inc."
                    required
                    {...register('organizationName')}
                  />
                </div>
                {errors.organizationName && (
                  <span className="error-text">{errors.organizationName.message}</span>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="organizationEmail">Organization Email *</label>
                <div className="input-wrapper">
                  <Mail size={18} />
                  <input
                    id="organizationEmail"
                    type="email"
                    placeholder="contact@company.com"
                    required
                    {...register('organizationEmail')}
                  />
                </div>
                {errors.organizationEmail && (
                  <span className="error-text">{errors.organizationEmail.message}</span>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="phone">Phone *</label>
                <div className="input-wrapper">
                  <Mail size={18} />
                  <input
                    id="phone"
                    type="tel"
                    placeholder="+1 (555) 000-0000"
                    required
                    {...register('phone')}
                  />
                </div>
                {errors.phone && <span className="error-text">{errors.phone.message}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="address">Street Address *</label>
                <div className="input-wrapper">
                  <Mail size={18} />
                  <input
                    id="address"
                    type="text"
                    placeholder="123 Business Street"
                    required
                    {...register('address')}
                  />
                </div>
                {errors.address && <span className="error-text">{errors.address.message}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="city">City *</label>
                <div className="input-wrapper">
                  <Mail size={18} />
                  <input
                    id="city"
                    type="text"
                    placeholder="New York"
                    required
                    {...register('city')}
                  />
                </div>
                {errors.city && <span className="error-text">{errors.city.message}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="country">Country *</label>
                <div className="input-wrapper">
                  <Mail size={18} />
                  <input
                    id="country"
                    type="text"
                    placeholder="United States"
                    required
                    {...register('country')}
                  />
                </div>
                {errors.country && <span className="error-text">{errors.country.message}</span>}
              </div>
            </div>
          </div>

          {/* Security Section */}
          <div className="form-section">
            <h3 className="section-title">🔐 Security</h3>
            <div className="form-grid">
              <div className="form-group full-width">
                <label htmlFor="password">Password *</label>
                <div className="input-wrapper">
                  <Lock size={18} />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Min 8 chars, 1 uppercase, 1 number"
                    required
                    {...register('password')}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {errors.password && <span className="error-text">{errors.password.message}</span>}

                {password && (
                  <div className="password-strength">
                    <div className="strength-bar">
                      <div className={`strength-fill strength-${passwordStrength}`}></div>
                    </div>
                    <span className={`strength-text strength-${passwordStrength}`}>
                      Strength: {passwordStrength === 'weak' && '⚠️ Weak'}
                      {passwordStrength === 'fair' && '😐 Fair'}
                      {passwordStrength === 'good' && '👍 Good'}
                      {passwordStrength === 'strong' && '✅ Strong'}
                    </span>
                  </div>
                )}
              </div>

              <div className="form-group full-width">
                <label htmlFor="confirmPassword">Confirm Password *</label>
                <div className="input-wrapper">
                  <Lock size={18} />
                  <input
                    id="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="Re-enter password"
                    required
                    {...register('confirmPassword')}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <span className="error-text">{errors.confirmPassword.message}</span>
                )}
              </div>
            </div>
          </div>

          {/* Terms & Agreement */}
          <div className="form-section">
            <div className="form-group checkbox">
              <input id="terms" type="checkbox" required {...register('agreeToTerms')} />
              <label htmlFor="terms">
                I agree to the <a href="#" className="link">Terms of Service</a> and{' '}
                <a href="#" className="link">Privacy Policy</a> *
              </label>
            </div>
            {errors.agreeToTerms && <span className="error-text">{errors.agreeToTerms.message}</span>}
          </div>

          {/* Submit Button */}
          <button type="submit" className="btn btn-primary btn-lg" disabled={isLoading || Object.keys(errors).length > 0}>
            {isLoading ? (
              <>
                <Spinner /> Creating Account...
              </>
            ) : (
              '✨ Create Account'
            )}
          </button>
          
          {Object.keys(errors).length > 0 && (
            <div style={{ marginTop: '12px', fontSize: '12px', color: '#ff6b6b', textAlign: 'center' }}>
              ⚠️ Please fix the errors above before submitting
            </div>
          )}
        </form>

        <div className="auth-footer">
          <p>
            Already have an account?{' '}
            <Link to="/login-2fa" className="auth-link">
              Login here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

function getPasswordStrength(password: string): 'weak' | 'fair' | 'good' | 'strong' {
  if (!password) return 'weak';

  let strength = 0;
  if (password.length >= 8) strength++;
  if (password.length >= 12) strength++;
  if (/[a-z]/.test(password)) strength++;
  if (/[A-Z]/.test(password)) strength++;
  if (/[0-9]/.test(password)) strength++;
  if (/[^A-Za-z0-9]/.test(password)) strength++;

  if (strength <= 2) return 'weak';
  if (strength <= 3) return 'fair';
  if (strength <= 4) return 'good';
  return 'strong';
}
