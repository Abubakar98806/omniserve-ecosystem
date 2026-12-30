const env = import.meta.env

/** Laravel API base URL, e.g. http://localhost:8000/api (no trailing slash). */
export const API_BASE_URL = (env.VITE_API_BASE_URL || 'http://localhost:8000/api').replace(/\/+$/, '')

/** Pusher settings from the build environment. Empty key = polling fallback. */
export const PUSHER_ENV = {
  key: env.VITE_PUSHER_APP_KEY || '',
  cluster: env.VITE_PUSHER_APP_CLUSTER || 'mt1',
  host: env.VITE_PUSHER_HOST || '',
  port: env.VITE_PUSHER_PORT ? Number(env.VITE_PUSHER_PORT) : undefined,
  scheme: env.VITE_PUSHER_SCHEME || '',
}

/** Polling interval used when real-time is unavailable. */
export const POLL_INTERVAL_MS = 5000

/** Shown in the footer of the sign-in page. */
export const APP_VERSION = 'v2.4.0'

/**
 * Optional shortcut for `npm run dev`: when both are set, clicking the build tag
 * on the sign-in page fills the form with this account. A production build drops
 * it, values included, because DEV is false there.
 */
export const DEV_AUTOFILL =
  import.meta.env.DEV && env.VITE_DEV_AUTOFILL_EMAIL && env.VITE_DEV_AUTOFILL_PASSWORD
    ? { email: env.VITE_DEV_AUTOFILL_EMAIL, password: env.VITE_DEV_AUTOFILL_PASSWORD }
    : null

/** Neutral platform brand used for the super admin's cross-tenant view. */
export const PLATFORM_BRAND = '#4f46e5'
