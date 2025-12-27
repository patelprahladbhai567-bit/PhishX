import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuthStore } from '../../store/authStore';
import { Alert } from '../Common/Alert';
import { Spinner } from '../Common/Spinner';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react';
import './Auth.css';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  rememberMe: z.boolean().optional(),
});

type LoginFormData = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login, error, isLoading, isAuthenticated } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // Watch for successful authentication and navigate
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormData) => {
    try {
      setLocalError(null);
      await login(data.email, data.password);
      // Navigation happens automatically via useEffect watching isAuthenticated
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || err?.message || 'Login failed. Please check your credentials.';
      setLocalError(errorMsg);
      console.error('Login error:', err);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-background">
        <div className="glow-orb glow-orb-1"></div>
        <div className="glow-orb glow-orb-2"></div>
      </div>

      <div className="auth-card">
        <div className="auth-header">
          <h1>PhishX</h1>
          <p>Email Security Platform</p>
        </div>

        {(error || localError) && (
          <Alert type="error" message={error || localError || 'An error occurred'} />
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="auth-form">
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <div className="input-wrapper">
              <Mail size={18} />
              <input
                id="email"
                type="email"
                placeholder="your@email.com"
                {...register('email')}
              />
            </div>
            {errors.email && <span className="error-text">{errors.email.message}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <div className="input-wrapper">
              <Lock size={18} />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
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
          </div>

          <div className="form-group checkbox">
            <input id="remember" type="checkbox" {...register('rememberMe')} />
            <label htmlFor="remember">Remember me for 30 days</label>
          </div>

          <button type="submit" className="btn btn-primary btn-lg" disabled={isLoading}>
            {isLoading ? <Spinner /> : 'Login'}
          </button>
        </form>

        <div className="auth-divider">OR</div>

        <div className="oauth-buttons">
          <button className="oauth-btn google">
            <span>🔵</span>
            Google
          </button>
          <button className="oauth-btn outlook">
            <span>📧</span>
            Outlook
          </button>
        </div>

        <div className="auth-footer">
          <p>
            Don't have an account?{' '}
            <Link to="/register" className="auth-link">
              Register here
            </Link>
          </p>
          <p>
            <Link to="/magic-link" className="auth-link">
              Forgot password?
            </Link>
          </p>
        </div>
      </div>

      <div className="auth-sidebar">
        <div className="sidebar-content">
          <h2>Protect Your Organization</h2>
          <ul>
            <li>🎯 Advanced phishing detection</li>
            <li>⚡ Real-time email scanning</li>
            <li>🔐 Custom security rules</li>
            <li>📊 Comprehensive analytics</li>
            <li>🛡️ Enterprise-grade protection</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
