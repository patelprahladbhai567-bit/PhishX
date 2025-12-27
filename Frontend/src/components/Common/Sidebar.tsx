import React from 'react';
import './Sidebar.css';
import { Link, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import {
  LayoutDashboard,
  Mail,
  Settings,
  Shield,
  BarChart3,
  Users,
  Globe,
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const location = useLocation();
  const { user } = useAuthStore();
  const userRole = localStorage.getItem('userRole');

  let menuItems = [
    { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard' },
    { icon: Mail, label: 'Scan History', path: '/scans/history' },
    { icon: Settings, label: 'Integrations', path: '/integrations' },
    { icon: Shield, label: 'Security Rules', path: '/custom-rules' },
    { icon: BarChart3, label: 'Analytics', path: '/analytics' },
  ];

  // Add Super Admin menu if user is Super Admin
  if (userRole === 'SUPER_ADMIN') {
    menuItems = [
      { icon: LayoutDashboard, label: 'Admin Dashboard', path: '/admin/dashboard' },
      { icon: Users, label: 'Organizations', path: '/admin/organizations' },
      { icon: BarChart3, label: 'Analytics', path: '/admin/analytics' },
    ];
  } else if ((user?.role as any) === 'admin' || (user?.role as any) === 'ADMIN') {
    // Organization Admin Menu
    menuItems = [
      { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard' },
      { icon: Users, label: 'Team Management', path: '/team-management' },
      { icon: Globe, label: 'Security Center', path: '/security-settings' },
      { icon: Mail, label: 'Scan History', path: '/scans/history' },
      { icon: Shield, label: 'Custom Rules', path: '/custom-rules' },
      { icon: BarChart3, label: 'Analytics', path: '/analytics' },
      { icon: Settings, label: 'Integrations', path: '/integrations' },
    ];
  }

  const isActive = (path: string) => location.pathname.startsWith(path);

  return (
    <aside className="sidebar">
      <div className="sidebar-content">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);

          return (
            <Link
              key={item.path}
              to={item.path}
              className={`sidebar-item ${active ? 'active' : ''}`}
              title={item.label}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>

      <div className="sidebar-footer">
        <Link to="/org-admin/settings" className="sidebar-footer-item">
          <Settings size={20} />
          <span>Settings</span>
        </Link>
      </div>
    </aside>
  );
};
