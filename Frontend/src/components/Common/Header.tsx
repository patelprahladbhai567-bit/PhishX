import React from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { Bell, Settings, LogOut, Menu, X } from 'lucide-react';
import './Header.css';

export const Header: React.FC = () => {
  const { user, logout } = useAuthStore();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [orgLogo, setOrgLogo] = React.useState<string | null>(null);

  React.useEffect(() => {
    // Load organization logo from localStorage whenever user changes (including orgId)
    if (user?.orgId) {
      // Only load org-specific logo to avoid mixing logos between organizations
      const logo = localStorage.getItem(`org_${user.orgId}_logo`);
      if (logo) {
        setOrgLogo(logo);
      } else {
        setOrgLogo(null);
      }
    }
  }, [user?.orgId]);

  const handleLogout = () => {
    logout();
  };

  return (
    <header className="header">
      <div className="container">
        <div className="header-content">
          <div className="header-logo">
            <Link to="/dashboard" className="logo-link">
              <span className="logo-icon">⚡</span>
              <h1>PhishX</h1>
            </Link>
          </div>

          <nav className={`header-nav ${mobileMenuOpen ? 'active' : ''}`}>
            <Link to="/dashboard">Dashboard</Link>
            {(user?.role || '').toString().toUpperCase() === 'ADMIN' && (
              <>
                <Link to="/org-admin">Security Center</Link>
                <Link to="/analytics">Analytics</Link>
              </>
            )}
            {(user?.role || '').toString().toUpperCase() !== 'ADMIN' && (
              <>
                <Link to="/scans/history">Email Scans</Link>
                <Link to="/integrations">Integrations</Link>
                <Link to="/custom-rules">Security Rules</Link>
                <Link to="/analytics">Analytics</Link>
              </>
            )}
          </nav>

          <div className="header-actions">
            <button className="icon-btn notification-btn" title="Notifications">
              <Bell size={20} />
              <span className="notification-badge">3</span>
            </button>

            <div className="user-menu">
              <div className="user-info">
                <div className="user-avatar">
                  {orgLogo ? (
                    <img 
                      src={orgLogo} 
                      alt="Organization Logo"
                      className="avatar-image"
                      title="Organization Logo"
                    />
                  ) : (
                    user?.name.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="user-details">
                  <div className="user-name">{user?.name}</div>
                  <div className="user-role">{user?.role}</div>
                </div>
              </div>

              <div className="dropdown-menu">
                {(user?.role || '').toString().toUpperCase() === 'ADMIN' ? (
                  <Link to="/org-admin/settings" className="dropdown-item">
                    <Settings size={16} />
                    Settings
                  </Link>
                ) : (
                  <Link to="/settings/profile" className="dropdown-item">
                    <Settings size={16} />
                    Settings
                  </Link>
                )}
                <button onClick={handleLogout} className="dropdown-item danger">
                  <LogOut size={16} />
                  Logout
                </button>
              </div>
            </div>

            <button
              className="mobile-menu-btn"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
