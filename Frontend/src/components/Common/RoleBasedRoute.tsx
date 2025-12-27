import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';

interface RoleBasedRouteProps {
  children: React.ReactNode;
  allowedRoles: string[];
  fallbackPath?: string;
}

/**
 * RoleBasedRoute: Protects routes based on user role
 * 
 * @param children - Component to render if authorized
 * @param allowedRoles - Array of allowed roles (e.g., ['ADMIN', 'ORG_MEMBER'])
 * @param fallbackPath - Path to redirect to if not authorized (defaults to '/login')
 */
export const RoleBasedRoute: React.FC<RoleBasedRouteProps> = ({ 
  children, 
  allowedRoles,
  fallbackPath = '/login'
}) => {
  const { user, isAuthenticated } = useAuthStore();

  // Check if user is authenticated
  if (!isAuthenticated || !user) {
    return <Navigate to={fallbackPath} replace />;
  }

  // Normalize user role to uppercase for comparison
  const userRole = (user.role || '').toString().toUpperCase();

  // Check if user has one of the allowed roles
  if (!allowedRoles.includes(userRole)) {
    console.warn(`🚫 Access denied: User role '${userRole}' not in allowed roles [${allowedRoles.join(', ')}]`);
    
    // Redirect super admin to their dashboard, everyone else to dashboard
    if (userRole === 'SUPER_ADMIN') {
      return <Navigate to="/super-admin/dashboard" replace />;
    }
    
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

export default RoleBasedRoute;
