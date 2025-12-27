/**
 * Secure Storage Utility
 * Provides methods for secure token and sensitive data storage
 * 
 * Current implementation uses localStorage with careful data isolation
 * Future: Can be upgraded to HttpOnly cookies or encrypted storage
 */

export const secureStorage = {
  /**
   * Store authentication token (use HttpOnly cookie in production)
   * For now, using localStorage with clear naming to identify sensitive data
   */
  setToken: (token: string): void => {
    try {
      localStorage.setItem('authToken', token);
    } catch (e) {
      console.error('Failed to store auth token');
    }
  },

  /**
   * Retrieve authentication token safely
   */
  getToken: (): string | null => {
    try {
      return localStorage.getItem('authToken');
    } catch (e) {
      console.error('Failed to retrieve auth token');
      return null;
    }
  },

  /**
   * Store user data (non-sensitive parts only)
   * Important: Never store password or sensitive credentials here
   */
  setUser: (user: any): void => {
    try {
      // Only store essential user info (id, email, role, orgId)
      // Filter out any sensitive fields
      const safeUser = {
        id: user.id,
        email: user.email,
        role: user.role,
        orgId: user.orgId,
        name: user.name,
      };
      localStorage.setItem('user', JSON.stringify(safeUser));
    } catch (e) {
      console.error('Failed to store user data');
    }
  },

  /**
   * Retrieve user data
   */
  getUser: (): any | null => {
    try {
      const user = localStorage.getItem('user');
      return user ? JSON.parse(user) : null;
    } catch (e) {
      console.error('Failed to retrieve user data');
      return null;
    }
  },

  /**
   * Store user role
   */
  setRole: (role: string): void => {
    try {
      localStorage.setItem('userRole', role.toUpperCase());
    } catch (e) {
      console.error('Failed to store user role');
    }
  },

  /**
   * Retrieve user role
   */
  getRole: (): string | null => {
    try {
      return localStorage.getItem('userRole');
    } catch (e) {
      console.error('Failed to retrieve user role');
      return null;
    }
  },

  /**
   * Clear all authentication data
   * Should be called on logout or when 401 is received
   */
  clearAuth: (): void => {
    try {
      localStorage.removeItem('authToken');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('userRole');
    } catch (e) {
      console.error('Failed to clear authentication data');
    }
  },

  /**
   * Clear specific item
   */
  removeItem: (key: string): void => {
    try {
      localStorage.removeItem(key);
    } catch (e) {
      console.error(`Failed to remove item: ${key}`);
    }
  },

  /**
   * Check if token exists and is valid (basic check)
   */
  hasValidToken: (): boolean => {
    const token = secureStorage.getToken();
    if (!token) return false;

    // Basic validation: JWT format check (3 parts separated by dots)
    const parts = token.split('.');
    if (parts.length !== 3) return false;

    // TODO: Add expiration check here in production
    // For now, rely on server-side JWT validation and 401 responses

    return true;
  },
};

export default secureStorage;
