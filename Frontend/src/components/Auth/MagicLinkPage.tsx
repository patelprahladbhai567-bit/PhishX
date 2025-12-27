import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { Alert } from '../Common/Alert';
import { Spinner } from '../Common/Spinner';
import { Mail, CheckCircle, AlertCircle } from 'lucide-react';
import api from '../../services/api';
import './Auth.css';

export const MagicLinkPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated } = useAuthStore();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const token = searchParams.get('token');
    if (token) {
      verifyToken(token);
    }
  }, [searchParams]);

  const verifyToken = async (token: string) => {
    setVerifying(true);
    setError(null);
    try {
      const response = await api.verifyMagicLink(token);
      const data = response.data as any;
      
      if (data.success) {
        localStorage.setItem('authToken', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        
        useAuthStore.setState({
          token: data.token,
          user: data.user,
          isAuthenticated: true,
        });
        
        setSuccess(true);
        setMessage('Magic link verified! Redirecting to dashboard...');
        setTimeout(() => navigate('/dashboard'), 2000);
      }
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Invalid or expired magic link';
      setError(errorMsg);
    } finally {
      setVerifying(false);
    }
  };

  const handleSendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    
    if (!email) {
      setError('Please enter your email address');
      setLoading(false);
      return;
    }

    try {
      const response = await api.resendMagicLink(email);
      const data = response.data as any;
      
      if (data.success) {
        setSuccess(true);
        setMessage(`Magic link sent to ${email}. Check your inbox!`);
        setEmail('');
      }
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to send magic link';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  if (isAuthenticated) {
    navigate('/dashboard');
    return null;
  }

  if (verifying) {
    return <Spinner fullscreen message="Verifying magic link..." />;
  }

  return (
    <div className="auth-container">
      <div className="auth-background">
        <div className="glow-orb glow-orb-1"></div>
        <div className="glow-orb glow-orb-2"></div>
        <div className="glow-orb glow-orb-3"></div>
      </div>

      <div className="auth-card">
        <div className="auth-header">
          <div className="auth-icon">
            <Mail size={32} />
          </div>
          <h2>Magic Link Login</h2>
          <p>Sign in with a link sent to your email</p>
        </div>

        {error && (
          <Alert
            type="error"
            message={error}
            icon={<AlertCircle size={18} />}
          />
        )}

        {success && (
          <Alert
            type="success"
            message={message}
            icon={<CheckCircle size={18} />}
          />
        )}

        {!success && (
          <form onSubmit={handleSendLink} className="auth-form">
            <div className="form-group">
              <label htmlFor="email">Email Address</label>
              <input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="auth-button primary"
            >
              {loading ? 'Sending...' : 'Send Magic Link'}
            </button>
          </form>
        )}

        <div className="auth-footer">
          <p>
            Want to use a password instead?{' '}
            <Link to="/login-2fa">Login with email</Link>
          </p>
          <p>
            Don't have an account?{' '}
            <Link to="/register">Register here</Link>
          </p>
        </div>
      </div>
    </div>
  );
};
