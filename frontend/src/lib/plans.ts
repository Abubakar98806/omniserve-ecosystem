import type { Plan } from './types'

/** Prices and branch limits mirror backend/app/Enums/TenantPlan.php. */
export const PLANS: { id: Plan; name: string; price: number; branchLimit: number; pitch: string; features: string[] }[] = [
  {
    id: 'starter',
    name: 'Starter',
    price: 29,
    branchLimit: 2,
    pitch: 'For a first location, or a second one on the way.',
    features: ['Branded online storefront', 'Live kitchen display', 'Analytics and order audit log', 'Menu and modifier management', 'Rider queue', 'Team accounts, receipts and CSV export'],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 79,
    branchLimit: 25,
    pitch: 'For groups running several kitchens at once.',
    features: ['Everything in Starter', 'Compare performance across branches', 'Filter the kitchen display by branch'],
  },
]

/** Currencies accepted by POST /api/register (backend/config/omniserve.php). */
export const CURRENCIES = ['USD', 'GBP', 'EUR', 'CAD', 'AUD', 'NZD', 'AED', 'SAR', 'PKR', 'INR', 'SGD', 'ZAR']
