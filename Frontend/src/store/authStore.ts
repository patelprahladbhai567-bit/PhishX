import { create } from 'zustand';
import { type User } from '../types';
import api from '../services/api';
import secureStorage from '../utils/secureStorage';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  // Actions
  login: (email: string, password: string) => Promise<void>;
  register: (payload: any) => Promise<void>;
  logout: () => void;
  setUser: (user: User) => void;
  initializeAuth: () => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,

  login: async (email: string, password: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await api.adminLogin(email, password) as any;
      const data = response.data;

      // Normalize role casing to uppercase for consistent checks across the app
      const normalizedUser = { ...data.user, role: (data.user.role || '').toString().toUpperCase() };
      
      // Use secure storage utility for token and auth data
      secureStorage.setToken(data.token);
      secureStorage.setUser(normalizedUser);
      secureStorage.setRole(normalizedUser.role);

      set({
        token: data.token,
        user: normalizedUser,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || err.message || 'Login failed';
      set({ error: errorMessage, isLoading: false });
      throw err;
    }
  },

  register: async (payload: any) => {
    set({ isLoading: true, error: null });
    try {
      // Map frontend field names to backend field names
      const backendPayload = {
        name: payload.fullName,
        email: payload.email,
        password: payload.password,
        orgName: payload.organizationName,
        orgEmail: payload.organizationEmail,
        phone: payload.phone,
        address: payload.address,
        city: payload.city,
        country: payload.country,
      };

      const response = await api.adminSignup(backendPayload) as any;
      const data = response.data;
      const normalizedUser = { ...data.user, role: (data.user.role || '').toString().toUpperCase() };

      // Use secure storage utility
      secureStorage.setToken(data.token);
      secureStorage.setUser(normalizedUser);
      secureStorage.setRole(normalizedUser.role);

      set({
        token: data.token,
        user: normalizedUser,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || err.message || 'Registration failed';
      set({ error: errorMessage, isLoading: false });
      throw err;
    }
  },

  logout: () => {
    // Use secure storage utility to clear auth data
    secureStorage.clearAuth();
    set({
      user: null,
      token: null,
      isAuthenticated: false,
      error: null,
    });
  },

  setUser: (user: User) => {
    set({ user });
    secureStorage.setUser(user);
  },

  initializeAuth: () => {
    const token = secureStorage.getToken();
    const user = secureStorage.getUser();

    if (token && user && secureStorage.hasValidToken()) {
      try {
        // Normalize role to uppercase so downstream components can rely on a consistent value
        user.role = (user.role || '').toString().toUpperCase();

        set({
          token,
          user,
          isAuthenticated: true,
        });
      } catch (err) {
        // Token validation failed, clear auth
        secureStorage.clearAuth();
        set({ isAuthenticated: false, token: null, user: null });
      }
    }
  },

  clearError: () => set({ error: null }),
}));
