/**
 * Security Headers Configuration
 * Implements Content Security Policy and other security headers for the frontend
 * 
 * These headers work in conjunction with backend Helmet.js headers
 * to provide defense-in-depth against common web vulnerabilities
 */

/**
 * CSP Header configuration
 * Restricts resource loading to prevent XSS, injection attacks
 */
export const cspHeaders = {
  'default-src': ["'self'"],
  'script-src': ["'self'", "'unsafe-inline'"], // React needs unsafe-inline for now, can be improved with nonce
  'style-src': ["'self'", "'unsafe-inline'"], // Tailwind/CSS-in-JS may need unsafe-inline
  'img-src': ["'self'", 'data:', 'https:'],
  'font-src': ["'self'", 'data:', 'https:'],
  'connect-src': ["'self'", 'http://localhost:8000', 'http://localhost:4000'], // Add your API domains
  'frame-ancestors': ["'none'"], // Prevent clickjacking
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
};

/**
 * Generate CSP header string from configuration
 */
export const generateCSPHeader = (): string => {
  return Object.entries(cspHeaders)
    .map(([key, values]) => `${key} ${values.join(' ')}`)
    .join('; ');
};

/**
 * Security headers to be applied via meta tags or headers
 */
export const securityHeaders = {
  'X-Content-Type-Options': 'nosniff', // Prevent MIME type sniffing
  'X-Frame-Options': 'DENY', // Prevent clickjacking
  'X-XSS-Protection': '1; mode=block', // Enable browser XSS filter
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains', // HSTS
  'Referrer-Policy': 'strict-origin-when-cross-origin', // Control referrer info
  'Permissions-Policy': 'geolocation=(), microphone=(), camera=()', // Restrict dangerous features
};

/**
 * Set CSP meta tag in document head
 * Call this early in app initialization
 */
export const setCSPMetaTag = (): void => {
  const cspMeta = document.createElement('meta');
  cspMeta.httpEquiv = 'Content-Security-Policy';
  cspMeta.content = generateCSPHeader();
  document.head.appendChild(cspMeta);
};

/**
 * Validate that response headers contain expected security headers
 * Useful for debugging and validation
 */
export const validateSecurityHeaders = (headers: Record<string, string>): {
  valid: boolean;
  missing: string[];
} => {
  const missing: string[] = [];

  // Check for critical headers
  const criticalHeaders = [
    'x-content-type-options',
    'x-frame-options',
    'content-security-policy',
  ];

  for (const header of criticalHeaders) {
    if (!headers[header] && !headers[header.toLowerCase()]) {
      missing.push(header);
    }
  }

  return {
    valid: missing.length === 0,
    missing,
  };
};

export default {
  cspHeaders,
  generateCSPHeader,
  securityHeaders,
  setCSPMetaTag,
  validateSecurityHeaders,
};
