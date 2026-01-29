/**
 * Authentication-related constants for the application.
 * Centralizes URLs and configuration values used across auth routes.
 */

/**
 * URL to redirect users to after logout.
 * The forceAuthn parameter ensures Keycloak prompts for credentials
 * even if the user has an active Keycloak session.
 */
export const LOGOUT_REDIRECT_URL = '/api/auth/login?forceAuthn=true';

/**
 * Session cookie name used by iron-session.
 */
export const SESSION_COOKIE_NAME = 'session';

/**
 * Public paths that don't require authentication.
 */
export const PUBLIC_PATHS = ['/', '/login'] as const;
