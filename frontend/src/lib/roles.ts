import type { Role } from './types'

export const ROLE_TITLES: Record<Role, string> = {
  super_admin: 'Super Admin',
  owner: 'Owner',
  kitchen: 'Kitchen',
  rider: 'Rider',
}

/** Which roles may open each protected screen. The API enforces the same rules. */
export const SCREEN_ROLES = {
  '/dashboard': ['super_admin', 'owner'],
  '/kds': ['owner', 'kitchen'],
  '/rider': ['rider'],
} as const satisfies Record<string, readonly Role[]>

/** Landing screen for each role after sign-in. */
export function homeFor(role: Role): keyof typeof SCREEN_ROLES {
  return role === 'kitchen' ? '/kds' : role === 'rider' ? '/rider' : '/dashboard'
}

export function canAccess(role: Role, path: string): boolean {
  const roles: readonly Role[] | undefined = SCREEN_ROLES[path.split(/[?#]/)[0] as keyof typeof SCREEN_ROLES]

  return roles?.includes(role) ?? false
}
