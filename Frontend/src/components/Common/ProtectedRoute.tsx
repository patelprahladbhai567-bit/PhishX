import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: 'admin' | 'user';
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requiredRole,
}) => {
  const { isAuthenticated, user } = useAuthStore();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Normalize role comparisons to be case-insensitive
  const userRole = (user?.role || '').toString().toUpperCase();
  const requiredRoleUpper = requiredRole ? requiredRole.toUpperCase() : undefined;

  if (requiredRoleUpper && userRole !== requiredRoleUpper) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};
