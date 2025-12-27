import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api from '../../services/api';
import { Spinner } from '../Common/Spinner';
import { Shield, Eye, EyeOff, Lock, Activity, Terminal, Radio, Wifi } from 'lucide-react';
import './SuperAdminLogin.css';

const superAdminLoginSchema = z.object({
  email: z.string().email('Valid email required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type SuperAdminLoginFormData = z.infer<typeof superAdminLoginSchema>;

export const SuperAdminLogin: React.FC = () => {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SuperAdminLoginFormData>({
    resolver: zodResolver(superAdminLoginSchema),
  });

  const onSubmit = async (data: SuperAdminLoginFormData) => {
    try {
      setError(null);
      setLoading(true);

      const response = await api.superAdminLogin(data.email, data.password);
      const result = response.data;

      if (result.success && result.token && result.user) {
        localStorage.setItem('authToken', result.token);
        localStorage.setItem('user', JSON.stringify(result.user));
        localStorage.setItem('userRole', 'SUPER_ADMIN');
        
        navigate('/super-admin/dashboard', { replace: true });
      } else {
        setError('Login failed: Invalid response from server');
      }
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || err?.message || 'Invalid credentials';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="super-admin-login">
      {/* Background Effects */}
      <div className="login-bg">
        <div className="matrix-rain"></div>
        <div className="code-stream"></div>
        <div className="grid-bg"></div>
      </div>

      {/* Main Container */}
      <div className="login-container">
        {/* Left Panel - Terminal and Map */}
        <div className="left-section">
          {/* Terminal Console */}
          <div className="terminal-box">
            <div className="terminal-header">
              <span className="dot red"></span>
              <span className="dot yellow"></span>
              <span className="dot green"></span>
              <span className="title">PHISHX SUPER ADMIN PORTAL v2.5</span>
            </div>
            <div className="terminal-content">
              <div className="terminal-line">
                <span className="prompt">admin@phishx:~#</span>
                <span className="text">Initializing Security Portal...</span>
                <span className="cursor">▌</span>
              </div>
              <div className="terminal-line">
                <span className="prompt">admin@phishx:~#</span>
                <span className="text typing">Verifying Credentials...</span>
              </div>
              <div className="terminal-line success">
                <span className="prompt">admin@phishx:~#</span>
                <span className="text">✓ Portal Access Enabled</span>
              </div>
              <div className="terminal-line">
                <span className="prompt">admin@phishx:~#</span>
                <span className="text">Authenticating Request...</span>
              </div>
              <div className="terminal-line success">
                <span className="prompt">admin@phishx:~#</span>
                <span className="text">✓ 14 Threat Vectors Detected</span>
              </div>
              <div className="terminal-line">
                <span className="prompt">admin@phishx:~#</span>
                <span className="text">Activating Real-Time Monitoring...</span>
              </div>
              <div className="terminal-line success">
                <span className="prompt">admin@phishx:~#</span>
                <span className="text">✓ Global Attack Map Loaded</span>
              </div>
              <div className="terminal-line">
                <span className="prompt">admin@phishx:~#</span>
                <span className="text">Establishing Secure Connection...</span>
              </div>
              <div className="terminal-line success">
                <span className="prompt">admin@phishx:~#</span>
                <span className="text">✓ Biometric Authentication Ready</span>
              </div>
            </div>
          </div>

          {/* World Map */}
          <div className="map-box">
            <svg viewBox="0 0 960 600" className="world-map">
              <defs>
                <filter id="glow">
                  <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
                  <feMerge>
                    <feMergeNode in="coloredBlur"/>
                    <feMergeNode in="SourceGraphic"/>
                  </feMerge>
                </filter>
                <marker id="packet-red" markerWidth="10" markerHeight="10" refX="5" refY="5" markerUnits="userSpaceOnUse">
                  <circle cx="5" cy="5" r="3" fill="#ff3860" filter="url(#glow)"/>
                </marker>
                <marker id="packet-green" markerWidth="10" markerHeight="10" refX="5" refY="5" markerUnits="userSpaceOnUse">
                  <circle cx="5" cy="5" r="3" fill="#00ff88" filter="url(#glow)"/>
                </marker>
                <marker id="packet-orange" markerWidth="10" markerHeight="10" refX="5" refY="5" markerUnits="userSpaceOnUse">
                  <circle cx="5" cy="5" r="3" fill="#ffa502" filter="url(#glow)"/>
                </marker>
              </defs>

              {/* Network Nodes */}
              <g className="points">
                <circle cx="170" cy="130" r="5" className="node" data-id="1" filter="url(#glow)"/>
                <circle cx="195" cy="210" r="5" className="node" data-id="2" filter="url(#glow)"/>
                <circle cx="360" cy="100" r="5" className="node" data-id="3" filter="url(#glow)"/>
                <circle cx="390" cy="200" r="5" className="node" data-id="4" filter="url(#glow)"/>
                <circle cx="520" cy="150" r="5" className="node" data-id="5" filter="url(#glow)"/>
                <circle cx="650" cy="120" r="5" className="node" data-id="6" filter="url(#glow)"/>
                <circle cx="660" cy="300" r="5" className="node" data-id="7" filter="url(#glow)"/>
                <circle cx="280" cy="450" r="5" className="node" data-id="8" filter="url(#glow)"/>
                <circle cx="520" cy="480" r="5" className="node" data-id="9" filter="url(#glow)"/>
                <circle cx="750" cy="420" r="5" className="node" data-id="10" filter="url(#glow)"/>
              </g>

              {/* Message Flow Lines (Thin, minimal visibility) */}
              <g className="connection-lines" opacity="0.2" stroke="rgba(0,255,136,0.4)" strokeWidth="1">
                {/* Node 1 connections */}
                <line x1="170" y1="130" x2="195" y2="210" className="line"/>
                <line x1="170" y1="130" x2="360" y2="100" className="line"/>
                <line x1="170" y1="130" x2="390" y2="200" className="line"/>
                <line x1="170" y1="130" x2="280" y2="450" className="line"/>
                {/* Node 2 connections */}
                <line x1="195" y1="210" x2="360" y2="100" className="line"/>
                <line x1="195" y1="210" x2="520" y2="150" className="line"/>
                <line x1="195" y1="210" x2="520" y2="480" className="line"/>
                {/* Node 3 connections */}
                <line x1="360" y1="100" x2="520" y2="150" className="line"/>
                <line x1="360" y1="100" x2="650" y2="120" className="line"/>
                <line x1="360" y1="100" x2="390" y2="200" className="line"/>
                {/* Node 4 connections */}
                <line x1="390" y1="200" x2="520" y2="150" className="line"/>
                <line x1="390" y1="200" x2="660" y2="300" className="line"/>
                <line x1="390" y1="200" x2="280" y2="450" className="line"/>
                {/* Node 5 connections */}
                <line x1="520" y1="150" x2="650" y2="120" className="line"/>
                <line x1="520" y1="150" x2="660" y2="300" className="line"/>
                <line x1="520" y1="150" x2="520" y2="480" className="line"/>
                {/* Node 6 connections */}
                <line x1="650" y1="120" x2="660" y2="300" className="line"/>
                <line x1="650" y1="120" x2="750" y2="420" className="line"/>
                {/* Node 7 connections */}
                <line x1="660" y1="300" x2="750" y2="420" className="line"/>
                <line x1="660" y1="300" x2="520" y2="480" className="line"/>
                {/* Node 8 connections */}
                <line x1="280" y1="450" x2="520" y2="480" className="line"/>
                <line x1="280" y1="450" x2="170" y2="130" className="line"/>
                {/* Node 9 connections */}
                <line x1="520" y1="480" x2="750" y2="420" className="line"/>
              </g>

              {/* Animated Message Packets */}
              <g className="message-packets">
                {/* Packet 1: 1→2 */}
                <circle cx="0" cy="0" r="2" className="packet packet-1" filter="url(#glow)"/>
                {/* Packet 2: 2→3 */}
                <circle cx="0" cy="0" r="2" className="packet packet-2" filter="url(#glow)"/>
                {/* Packet 3: 3→5 */}
                <circle cx="0" cy="0" r="2" className="packet packet-3" filter="url(#glow)"/>
                {/* Packet 4: 1→3 */}
                <circle cx="0" cy="0" r="2" className="packet packet-4" filter="url(#glow)"/>
                {/* Packet 5: 5→6 */}
                <circle cx="0" cy="0" r="2" className="packet packet-5" filter="url(#glow)"/>
                {/* Packet 6: 4→7 */}
                <circle cx="0" cy="0" r="2" className="packet packet-6" filter="url(#glow)"/>
                {/* Packet 7: 6→7 */}
                <circle cx="0" cy="0" r="2" className="packet packet-7" filter="url(#glow)"/>
                {/* Packet 8: 7→10 */}
                <circle cx="0" cy="0" r="2" className="packet packet-8" filter="url(#glow)"/>
                {/* Packet 9: 2→5 */}
                <circle cx="0" cy="0" r="2" className="packet packet-9" filter="url(#glow)"/>
                {/* Packet 10: 8→9 */}
                <circle cx="0" cy="0" r="2" className="packet packet-10" filter="url(#glow)"/>
                {/* Packet 11: 5→9 */}
                <circle cx="0" cy="0" r="2" className="packet packet-11" filter="url(#glow)"/>
                {/* Packet 12: 4→8 */}
                <circle cx="0" cy="0" r="2" className="packet packet-12" filter="url(#glow)"/>
              </g>
            </svg>
            <div className="map-legend">
              <div className="legend-item">
                <span className="legend-dot critical"></span>
                <span>Critical</span>
              </div>
              <div className="legend-item">
                <span className="legend-dot high"></span>
                <span>High</span>
              </div>
              <div className="legend-item">
                <span className="legend-dot medium"></span>
                <span>Medium</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel - Login Form */}
        <div className="right-section">
          <div className="form-box">
            <h1 className="form-title">SUPER ADMIN LOGIN</h1>
            <p className="form-subtitle">Enterprise Command Center</p>

            {/* Status Indicators */}
            <div className="status-bar">
              <div className="status-item online">
                <Radio size={12} />
                <span>SYSTEM ONLINE</span>
              </div>
              <div className="status-item">
                <Activity size={12} />
                <span>MONITORING ACTIVE</span>
              </div>
              <div className="status-item">
                <Wifi size={12} />
                <span>SECURE CHANNEL</span>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="alert-box error">
                <span className="icon">⚠️</span>
                <span>{error}</span>
              </div>
            )}

            {/* Login Form */}
            <form onSubmit={handleSubmit(onSubmit)} className="login-form">
              {/* Email Field */}
              <div className="form-group">
                <label className="form-label">
                  <Terminal size={14} />
                  ADMIN EMAIL
                </label>
                <div className="input-wrapper">
                  <input
                    type="email"
                    placeholder="admin@company.com"
                    {...register('email')}
                    disabled={loading}
                    className="form-input"
                  />
                  <div className="input-line"></div>
                </div>
                {errors.email && <span className="error-text">{errors.email.message}</span>}
              </div>

              {/* Password Field */}
              <div className="form-group">
                <label className="form-label">
                  <Lock size={14} />
                  MASTER PASSWORD
                </label>
                <div className="input-wrapper">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••••••••••"
                    {...register('password')}
                    disabled={loading}
                    className="form-input"
                  />
                  <button
                    type="button"
                    className="toggle-btn"
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                  <div className="input-line"></div>
                </div>
                {errors.password && <span className="error-text">{errors.password.message}</span>}
              </div>

              {/* Submit Button */}
              <button type="submit" className="submit-btn" disabled={loading}>
                {loading ? (
                  <>
                    <Spinner />
                    <span>AUTHENTICATING...</span>
                  </>
                ) : (
                  <>
                    <Shield size={16} />
                    <span>GRANT ACCESS</span>
                  </>
                )}
              </button>
            </form>

            {/* Security Info */}
            <div className="security-info">
              <div className="info-item">
                <span className="icon">▶</span>
                <span>Multi-Layer Encryption</span>
              </div>
              <div className="info-item">
                <span className="icon">▶</span>
                <span>Biometric Authentication</span>
              </div>
              <div className="info-item">
                <span className="icon">▶</span>
                <span>Real-Time Threat Monitoring</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
