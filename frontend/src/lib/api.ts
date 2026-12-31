import axios, { AxiosError, type AxiosRequestConfig } from 'axios'
import { API_BASE_URL } from './config'
import type {
  AdminTenant,
  AnalyticsOverview,
  AuditEntry,
  Branch,
  Category,
  KdsResponse,
  LoginResponse,
  MeResponse,
  MenuItem,
  NewMenuItem,
  NewTeamMember,
  Order,
  OrderStatus,
  Paginated,
  PlaceOrderPayload,
  RegisterPayload,
  RiderQueue,
  StorefrontMenu,
  TeamMember,
  Tenant,
  TrackedOrder,
  WorkspacePatch,
} from './types'

/**
 * Credentials for an authenticated call.
 * tenantSlug is sent as X-Tenant-Slug; null omits the header (super admin cross-tenant view).
 * onExpired is invoked on a 401 so the session can be closed.
 */
export interface AuthContext {
  token: string
  tenantSlug: string | null
  onExpired?: () => void
}

export class ApiError extends Error {
  readonly status: number
  readonly errors: Record<string, string[]>
  readonly retryAfter: number | null

  constructor(message: string, status: number, errors: Record<string, string[]> = {}, retryAfter: number | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
    this.retryAfter = retryAfter
  }

  /** First validation message for a field, if any. */
  field(name: string): string | undefined {
    return this.errors[name]?.[0]
  }
}

const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60_000,
  headers: { Accept: 'application/json' },
})

function toApiError(error: unknown): ApiError {
  if (error instanceof AxiosError) {
    if (!error.response) {
      return new ApiError("We can't reach OmniServe right now. Check your connection and try again.", 0)
    }

    const data = (error.response.data ?? {}) as { message?: string; errors?: Record<string, string[]>; retry_after?: number }
    const retryHeader = Number(error.response.headers['retry-after'])

    return new ApiError(
      data.message || error.message,
      error.response.status,
      data.errors ?? {},
      data.retry_after ?? (Number.isFinite(retryHeader) ? retryHeader : null),
    )
  }

  return new ApiError(error instanceof Error ? error.message : 'Unexpected error', 0)
}

async function request<T>(config: AxiosRequestConfig, auth?: AuthContext): Promise<T> {
  const headers: Record<string, string> = { ...(config.headers as Record<string, string> | undefined) }

  if (auth) {
    headers.Authorization = `Bearer ${auth.token}`
    if (auth.tenantSlug) {
      headers['X-Tenant-Slug'] = auth.tenantSlug
    }
  }

  try {
    const response = await http.request<T>({ ...config, headers })
    return response.data
  } catch (error) {
    const apiError = toApiError(error)
    if (apiError.status === 401 && auth?.onExpired) {
      auth.onExpired()
    }
    throw apiError
  }
}

export interface AnalyticsParams {
  days?: number
  branch_id?: number | null
}

export interface OrdersParams {
  status?: OrderStatus | ''
  branch_id?: number | null
  search?: string
  page?: number
  per_page?: number
}

const clean = <T extends object>(params: T): Partial<T> =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value !== null && value !== undefined && value !== '')) as Partial<T>

export const api = {
  ping: () => request<{ status: string; timestamp: string }>({ url: '/ping' }),

  login: (credentials: { email: string; password: string; remember: boolean }) =>
    request<LoginResponse>({ method: 'POST', url: '/login', data: credentials }),

  register: (payload: RegisterPayload) => request<LoginResponse>({ method: 'POST', url: '/register', data: payload }),

  logout: (auth: AuthContext) => request<{ status: string }>({ method: 'POST', url: '/logout' }, auth),

  forgotPassword: (email: string) => request<{ message: string }>({ method: 'POST', url: '/forgot-password', data: { email } }),

  resetPassword: (payload: { token: string; email: string; password: string }) =>
    request<{ message: string }>({ method: 'POST', url: '/reset-password', data: payload }),

  impersonate: (auth: AuthContext, userId: number) =>
    request<LoginResponse>({ method: 'POST', url: '/admin/impersonate', data: { user_id: userId } }, auth),

  stopImpersonation: (auth: AuthContext, impersonationId: number) =>
    request<{ status: string; ended: number }>({ method: 'POST', url: '/admin/stop-impersonation', data: { impersonation_id: impersonationId } }, auth),

  adminTenants: (auth: AuthContext) => request<{ data: AdminTenant[] }>({ url: '/admin/tenants' }, auth),

  auditLogs: (auth: AuthContext, page: number) => request<Paginated<AuditEntry>>({ url: '/admin/audit-logs', params: { page, per_page: 20 } }, auth),

  me: (auth: AuthContext) => request<MeResponse>({ url: '/me' }, auth),

  analytics: (auth: AuthContext, params: AnalyticsParams) =>
    request<AnalyticsOverview>({ url: '/analytics/overview', params: clean(params) }, auth),

  kds: (auth: AuthContext, branchId?: number | null) =>
    request<KdsResponse>({ url: '/kds/orders', params: clean({ branch_id: branchId }) }, auth),

  updateOrderStatus: (auth: AuthContext, orderId: number, body: { status: OrderStatus; rider_id?: number; note?: string }) =>
    request<{ data: Order }>({ method: 'PATCH', url: `/orders/${orderId}/status`, data: body }, auth),

  orders: (auth: AuthContext, params: OrdersParams) =>
    request<Paginated<Order>>({ url: '/orders', params: clean(params) }, auth),

  order: (auth: AuthContext, orderId: number) => request<{ data: Order }>({ url: `/orders/${orderId}` }, auth),

  /** The matching orders as CSV text. */
  exportOrders: (auth: AuthContext, params: Pick<OrdersParams, 'status' | 'branch_id' | 'search'>) =>
    request<string>({ url: '/orders/export', params: clean(params) }, auth),

  menu: (auth: AuthContext) => request<{ data: Category[] }>({ url: '/menu' }, auth),

  updateMenuItem: (auth: AuthContext, itemId: number, body: Partial<Pick<MenuItem, 'is_available' | 'price' | 'prep_time_mins'>>) =>
    request<{ data: MenuItem }>({ method: 'PATCH', url: `/menu-items/${itemId}`, data: body }, auth),

  createMenuItem: (auth: AuthContext, body: NewMenuItem) => request<{ data: MenuItem }>({ method: 'POST', url: '/menu-items', data: body }, auth),

  updateWorkspace: (auth: AuthContext, body: WorkspacePatch) => request<{ data: Tenant }>({ method: 'PATCH', url: '/workspace', data: body }, auth),

  updateBranch: (auth: AuthContext, branchId: number, body: Partial<Pick<Branch, 'name' | 'address' | 'phone' | 'is_active'>>) =>
    request<{ data: Branch }>({ method: 'PATCH', url: `/branches/${branchId}`, data: body }, auth),

  team: (auth: AuthContext) => request<{ data: TeamMember[] }>({ url: '/team' }, auth),

  addTeamMember: (auth: AuthContext, body: NewTeamMember) => request<{ data: TeamMember }>({ method: 'POST', url: '/team', data: body }, auth),

  updateTeamMember: (auth: AuthContext, memberId: number, body: Partial<Pick<TeamMember, 'name' | 'phone' | 'role' | 'is_active'>>) =>
    request<{ data: TeamMember }>({ method: 'PATCH', url: `/team/${memberId}`, data: body }, auth),

  riderOrders: (auth: AuthContext) => request<RiderQueue>({ url: '/rider/orders' }, auth),

  storefrontMenu: (slug: string) => request<StorefrontMenu>({ url: `/storefront/${encodeURIComponent(slug)}/menu` }),

  placeOrder: (slug: string, payload: PlaceOrderPayload) =>
    request<{ data: Order; tracking: { token: string } }>({ method: 'POST', url: `/storefront/${encodeURIComponent(slug)}/orders`, data: payload }),

  trackOrder: (slug: string, token: string) =>
    request<{ data: TrackedOrder }>({ url: `/storefront/${encodeURIComponent(slug)}/track/${encodeURIComponent(token)}` }),
}

/** Stable identity for query keys (never put the raw token in a key). */
export function authKey(auth: AuthContext | null | undefined): string {
  if (!auth) {
    return 'guest'
  }

  return `${auth.token.split('|')[0]}:${auth.tenantSlug ?? '*'}`
}
