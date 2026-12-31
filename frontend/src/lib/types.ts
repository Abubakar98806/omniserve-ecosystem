/** Types mirroring the Laravel API resources in backend/app/Http/Resources. */

export type Role = 'super_admin' | 'owner' | 'kitchen' | 'rider'
export type OrderStatus = 'pending' | 'preparing' | 'ready' | 'dispatched' | 'delivered' | 'cancelled'
export type KitchenStatus = Extract<OrderStatus, 'pending' | 'preparing' | 'ready'>
export type OrderType = 'delivery' | 'pickup' | 'dine_in'
export type Plan = 'starter' | 'pro'
export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'cancelled'

export interface Branch {
  id: number
  name: string
  address: string
  phone: string | null
  latitude: number | null
  longitude: number | null
  is_active: boolean
}

export interface Tenant {
  id: number
  name: string
  slug: string
  plan: Plan
  subscription_status: SubscriptionStatus
  branding: { primary_color: string; logo_url: string | null }
  currency: string
  timezone: string
  tax_rate: number
  delivery_fee: number
  branches?: Branch[]
}

export interface User {
  id: number
  tenant_id: number | null
  name: string
  email: string
  phone: string | null
  role: Role
  role_label: string
}

export interface RealtimeConfig {
  driver: string
  key: string | null
  cluster: string | null
  host: string | null
  port: number | null
  scheme: string | null
  auth_endpoint: string
  channel: string | null
  events: string[]
}

export interface Impersonation {
  id: number
  impersonator: { id: number; name: string; email: string }
}

export interface LoginResponse {
  token: string
  token_type: 'Bearer'
  expires_at: string
  user: User
  tenant: Tenant | null
  headers: Record<string, string>
  realtime: RealtimeConfig
  impersonation: Impersonation | null
}

export interface MeResponse {
  user: User
  tenant: Tenant | null
  cross_tenant: boolean
  realtime: RealtimeConfig
  impersonation: Impersonation | null
}

export interface ModifierOption {
  name: string
  price: number
}

export interface ModifierGroup {
  group: string
  required?: boolean
  max?: number
  options: ModifierOption[]
}

export interface MenuItem {
  id: number
  category_id: number
  name: string
  slug: string
  description: string | null
  price: number
  image_url: string | null
  modifiers: ModifierGroup[]
  prep_time_mins: number
  is_available: boolean
}

export interface Category {
  id: number
  name: string
  slug: string
  sort_order: number
  items: MenuItem[]
}

export interface StorefrontMenu {
  tenant: Tenant
  branches: Branch[]
  categories: Category[]
  popular_item_ids: number[]
}

export interface SelectedModifier {
  group: string
  option: string
  price: number
}

export interface OrderItem {
  id: number
  menu_item_id: number | null
  name: string
  quantity: number
  unit_price: number
  line_total: number
  modifiers: SelectedModifier[]
  prep_time_mins: number
  notes: string | null
}

export interface StatusLog {
  id: number
  from: OrderStatus | null
  to: OrderStatus
  user_id: number | null
  user: { id: number; name: string; role: Role } | null
  impersonator?: { id: number; name: string } | null
  ip_address: string | null
  note: string | null
  at: string
}

export interface Order {
  id: number
  tenant_id: number
  order_number: string
  type: OrderType
  status: OrderStatus
  customer: { name: string; phone: string | null; email: string | null }
  delivery_address: string | null
  table_number: string | null
  notes: string | null
  totals: { subtotal: number; tax: number; delivery_fee: number; total: number }
  estimated_prep_mins: number
  timer: {
    stage_elapsed_seconds: number
    total_elapsed_seconds: number
    target_seconds: number
    is_late: boolean
  }
  timeline: {
    placed_at: string
    preparing_started_at: string | null
    ready_at: string | null
    dispatched_at: string | null
    delivered_at: string | null
    cancelled_at: string | null
  }
  branch?: { id: number; name: string; address: string; phone: string | null }
  rider?: { id: number; name: string; phone: string | null } | null
  items?: OrderItem[]
  status_logs?: StatusLog[]
}

export interface KdsResponse {
  data: Record<KitchenStatus, Order[]>
  meta: {
    counts: Record<KitchenStatus, number>
    total: number
    late: number
    server_time: string
  }
}

export interface Paginated<T> {
  data: T[]
  meta: { current_page: number; last_page: number; per_page: number; total: number; from: number | null; to: number | null }
}

export interface AnalyticsOverview {
  meta: {
    scope: 'tenant' | 'platform'
    tenant: string | null
    currency: string | null
    timezone: string
    days: number
    from: string
    to: string
    branch_id: number | null
  }
  summary: {
    revenue: number
    orders: number
    completed_orders: number
    cancelled_orders: number
    cancellation_rate: number
    average_order_value: number
  }
  previous: { revenue: number; orders: number; average_order_value: number; average_prep_mins: number | null }
  branches: { branch_id: number; tenant_id: number; name: string; revenue: number; orders: number; average_order_value: number }[]
  prep_time: {
    average_prep_mins: number | null
    average_queue_wait_mins: number | null
    average_fulfilment_mins: number | null
    sample_size: number
  }
  peak_hours: { peak_hour: number | null; hours: { hour: number; label: string; orders: number; revenue: number }[] }
  /** previous_revenue: the same day, one period earlier. */
  revenue_by_day: { date: string; orders: number; revenue: number; previous_revenue: number }[]
  top_items: { name: string; quantity: number; revenue: number }[]
  active_orders: Record<'pending' | 'preparing' | 'ready' | 'dispatched' | 'total', number>
  saas: null | {
    tenants_total: number
    by_plan: Record<Plan, number>
    by_subscription_status: Record<SubscriptionStatus, number>
    mrr: number
    tenants: {
      id: number
      name: string
      slug: string
      plan: Plan
      subscription_status: SubscriptionStatus
      primary_color: string
      logo_url: string | null
      currency: string
      revenue: number
      orders: number
    }[]
  }
}

export interface PlaceOrderPayload {
  branch_id: number
  type: OrderType
  customer_name: string
  customer_phone?: string | null
  customer_email?: string | null
  delivery_address?: string | null
  table_number?: string | null
  notes?: string | null
  items: { menu_item_id: number; quantity: number; notes?: string | null; modifiers: { group: string; option: string }[] }[]
}

export interface TrackedOrder {
  order_number: string
  type: OrderType
  status: OrderStatus
  is_final: boolean
  customer_name: string
  delivery_address: string | null
  table_number: string | null
  estimated_prep_mins: number
  totals: Order['totals']
  timeline: Order['timeline']
  branch: { name: string; address: string; phone: string | null }
  items: { name: string; quantity: number; line_total: number; modifiers: string[]; notes: string | null }[]
}

export interface RegisterPayload {
  restaurant_name: string
  name: string
  email: string
  password: string
  currency: string
  plan: Plan
  timezone?: string
}

export interface RiderQueue {
  data: { available: Order[]; assigned: Order[] }
  meta: { available_count: number; assigned_count: number; delivered_today: number; server_time: string }
}

export interface NewMenuItem {
  category_id: number
  name: string
  description: string | null
  price: number
  prep_time_mins: number
  image_url: string | null
}

export type WorkspacePatch = Partial<Pick<Tenant, 'name' | 'timezone' | 'tax_rate' | 'delivery_fee'> & { primary_color: string }>

export type StaffRole = Exclude<Role, 'super_admin'>

export interface TeamMember {
  id: number
  name: string
  email: string
  phone: string | null
  role: StaffRole
  is_active: boolean
  added_at: string
}

export interface NewTeamMember {
  name: string
  email: string
  phone: string | null
  role: StaffRole
  password: string
}

export interface AdminTenant {
  id: number
  name: string
  slug: string
  subscription_status: SubscriptionStatus
  users: { id: number; name: string; email: string; role: Role }[]
}

export interface AuditEntry {
  id: number
  event: string
  actor: { id: number; name: string; role: Role } | null
  impersonator: { id: number; name: string; role: Role } | null
  tenant: { id: number; name: string } | null
  metadata: Record<string, unknown> | null
  ip_address: string | null
  at: string
}
