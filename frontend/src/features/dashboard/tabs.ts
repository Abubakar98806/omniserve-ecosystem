export type Tab = 'overview' | 'orders' | 'menu' | 'team' | 'settings' | 'access'

/** Platform view (super admin, all workspaces) and workspace view show different sections. */
export const PLATFORM_TABS: readonly Tab[] = ['overview', 'orders', 'access']
export const WORKSPACE_TABS: readonly Tab[] = ['overview', 'orders', 'menu', 'team', 'settings']

export const TAB_TITLES: Record<Tab, string> = {
  overview: 'Overview',
  orders: 'Orders & Audit',
  menu: 'Menu Management',
  team: 'Team',
  settings: 'Settings',
  access: 'Access Log',
}

export const tabHref = (tab: Tab) => (tab === 'overview' ? '/dashboard' : `/dashboard?tab=${tab}`)
