import type { Envelope, LeaveBalance, LeaveType, LoginResponse, MeResponse } from './types'
export type { LeaveBalance, LeaveType }

const ACCESS_KEY = 'levio.access'
const SESSION_HINT = 'levio.hasSession'

let accessToken: string | null = sessionStorage.getItem(ACCESS_KEY)
let refreshInFlight: Promise<boolean> | null = null

export class ApiError extends Error {
  status: number
  errors: string[]

  constructor(status: number, message: string, errors: string[] = []) {
    super(message)
    this.status = status
    this.errors = errors
  }
}

async function request(path: string, init: RequestInit): Promise<Response> {
  const signal = AbortSignal.timeout(30000)
  try {
    return await fetch(path, { ...init, signal })
  } catch {
    const problem = signal.aborted ? 'The request timed out.' : 'Could not connect to Levio.'
    const guidance = init.method && init.method !== 'GET' && !path.startsWith('/api/Auth/')
      ? 'Check whether the change was saved before trying again.'
      : 'Check your connection and try again.'
    throw new ApiError(0, problem + ' ' + guidance)
  }
}

async function responseError(res: Response): Promise<ApiError> {
  const body = await res.json().catch(() => null)
  const source = body?.errors
  const errors = (Array.isArray(source) ? source : Object.values(source ?? {}).flat())
    .filter((value): value is string => typeof value === 'string' && !!value.trim())
  const messages: Record<number, string> = {
    400: 'Check the submitted values and try again.',
    401: 'Invalid email or password.',
    403: 'You do not have permission to perform this action.',
    404: 'The requested record could not be found.',
    409: 'This record has changed. Refresh and try again.',
    429: 'Too many attempts. Please wait a minute and try again.',
  }
  if (res.status >= 500) {
    const id = res.headers.get('X-Request-Id')
    return new ApiError(res.status, 'Levio could not complete the request. Please try again later.' + (id ? ' Reference ' + id : ''))
  }
  const message = errors[0] || body?.message || body?.Message || messages[res.status] || 'Request failed. Please try again.'
  return new ApiError(res.status, typeof message === 'string' ? message : 'Request failed.', errors)
}

export function setAccessToken(token: string | null): void {
  accessToken = token
  localStorage.removeItem('levio.user')
  if (token) {
    sessionStorage.setItem(ACCESS_KEY, token)
    localStorage.setItem(SESSION_HINT, '1')
  } else {
    sessionStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(SESSION_HINT)
  }
}

export function getAccessToken(): string | null {
  return accessToken
}

export async function tryRefresh(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const res = await request('/api/Auth/refresh-token', {
          method: 'POST',
          credentials: 'include',
        })
        if (res.status === 401) return false
        if (!res.ok) throw await responseError(res)
        const body = (await res.json()) as LoginResponse
        if (!body?.accessToken) throw new ApiError(502, 'Could not renew the session.')
        setAccessToken(body.accessToken)
        return true
      } finally {
        refreshInFlight = null
      }
    })()
  }
  return refreshInFlight
}

async function parseEnvelope(res: Response): Promise<Envelope<unknown>> {
  // DELETE and similar actions answer 204 No Content with an empty body.
  if (res.status === 204) {
    return { success: true, message: '', data: null, errors: [], meta: null }
  }
  const body = await res.json().catch(() => null)
  if (body == null) throw new ApiError(502, 'Unexpected server response. Refresh to check the latest data.')
  if (typeof body === 'object' && 'success' in body) {
    if (body.success !== true) throw new ApiError(400, body.message || 'Request failed.', body.errors)
    return { data: null, message: '', errors: [], meta: null, ...body }
  }
  return { success: true, message: '', data: body, errors: [], meta: null }
}

// Concurrent and late 401s should share a single refresh token rotation.
async function authorizedFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const send = () => {
    const headers = new Headers(init.headers)
    if (accessToken) headers.set('Authorization', 'Bearer ' + accessToken)
    if (init.body) headers.set('Content-Type', 'application/json')
    return request(path, { ...init, headers, credentials: 'include' })
  }
  const original = accessToken
  let res = await send()
  if (res.status === 401) {
    const renewed = original !== accessToken ? !!accessToken : await tryRefresh()
    if (renewed) res = await send()
    if (res.status === 401) {
      setAccessToken(null)
      if (path !== '/api/Auth/me' || init.method) window.location.replace('/login')
      throw new ApiError(401, 'Your session has expired. Please sign in again.')
    }
  }
  return res
}

async function call<T>(path: string, init: RequestInit = {}): Promise<Envelope<T>> {
  const res = await authorizedFetch(path, init)
  if (!res.ok) throw await responseError(res)
  return await parseEnvelope(res) as Envelope<T>
}

export async function getData<T>(path: string): Promise<{ data: T; meta: Envelope<T>['meta'] }> {
  const env = await call<T>(path)
  if (!env.success || env.data === null) {
    throw new ApiError(400, env.message || 'Request failed', env.errors)
  }
  return { data: env.data, meta: env.meta }
}

// Calls endpoints that return a bare payload instead of an envelope (e.g. /api/Auth/me).
async function callRaw<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await authorizedFetch(path, init)
  if (!res.ok) throw await responseError(res)
  const body = await res.json().catch(() => null) as T | null
  if (body === null) throw new ApiError(500, 'Empty response from server')
  return body
}

export async function postData<T>(path: string, payload?: unknown): Promise<T> {
  const env = await call<T>(path, { method: 'POST', body: payload === undefined ? undefined : JSON.stringify(payload) })
  if (!env.success || env.data === null) {
    if (env.success) return undefined as T
    throw new ApiError(400, env.message || 'Request failed', env.errors)
  }
  return env.data
}

export async function putData<T>(path: string, payload: unknown): Promise<T> {
  const env = await call<T>(path, { method: 'PUT', body: JSON.stringify(payload) })
  if (!env.success || env.data === null) {
    if (env.success) return undefined as T
    throw new ApiError(400, env.message || 'Request failed', env.errors)
  }
  return env.data
}

export async function deleteData(path: string): Promise<void> {
  const env = await call<unknown>(path, { method: 'DELETE' })
  if (!env.success) throw new ApiError(400, env.message || 'Request failed', env.errors)
}

export async function loginRequest(email: string, password: string): Promise<LoginResponse> {
  const res = await request('/api/Auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, password }),
  })
  if (!res.ok) throw await responseError(res)
  const body = await res.json().catch(() => null) as LoginResponse | null
  if (!body?.accessToken || !body.user?.id) throw new ApiError(502, 'Could not verify your account. Please try again.')
  return body
}

export async function logoutRequest(): Promise<void> {
  try {
    await refreshInFlight?.catch(() => false)
    await request('/api/Auth/logout', { method: 'POST', credentials: 'include' })
  } catch {
    // network failures still clear the local session
  }
  setAccessToken(null)
}

let bootstrap: Promise<MeResponse | null> | undefined

export function meRequest(): Promise<MeResponse | null> {
  // A new visitor has no cookie to rotate. Avoid spending a login rate-limit slot.
  if (!accessToken && !localStorage.getItem(SESSION_HINT) && !localStorage.getItem('levio.user')) {
    return Promise.resolve(null)
  }
  bootstrap ??= callRaw<MeResponse>('/api/Auth/me')
    .then(me => {
      setAccessToken(accessToken)
      return normalizeMe(me)
    })
    .catch(error => {
      if (error instanceof ApiError && error.status === 401) return null
      throw error
    })
    .finally(() => { bootstrap = undefined })
  return bootstrap
}

// The API emits the user id as a string claim on /me but as a number on login —
// normalize so comparisons like `d.userId === user.id` always work.
function normalizeMe(me: MeResponse): MeResponse {
  return { ...me, id: Number(me.id) }
}

// ===== Organization API =====
export interface OrganizationDto {
  id: number; name: string; code: string; plan: string; isActive: boolean; maxEmployees: number;
  contactEmail: string | null; contactPhone: string | null; address: string | null;
  city: string | null; country: string | null; timeZoneId: string; leaveYearStartMonth: number
}

export async function getOrganization(): Promise<OrganizationDto> {
  const env = await call<OrganizationDto>('/api/v1/organizations')
  if (!env.success || env.data === null) throw new ApiError(400, env.message || 'Failed to load organization', env.errors)
  return env.data
}

export async function updateOrganization(payload: {
  name?: string; contactEmail?: string; contactPhone?: string; address?: string;
  city?: string; country?: string; timeZoneId?: string; leaveYearStartMonth?: number; maxEmployees?: number
}): Promise<void> {
  const env = await call('/api/v1/organizations', {
    method: 'PUT', body: JSON.stringify(payload),
  })
  if (!env.success) throw new ApiError(400, env.message || 'Failed to update organization', env.errors)
}

// ===== Department API =====
export interface DepartmentDto {
  id: number; name: string; description: string | null; managerId: number | null;
  managerName: string | null; employeeCount: number
}

export async function listDepartments(): Promise<DepartmentDto[]> {
  const env = await call<DepartmentDto[]>('/api/v1/departments')
  if (!env.success || env.data === null) throw new ApiError(400, env.message || 'Failed to load departments', env.errors)
  return env.data
}

export async function createDepartment(payload: {
  name: string; description?: string; managerId?: number
}): Promise<void> {
  const env = await call('/api/v1/departments', { method: 'POST', body: JSON.stringify(payload) })
  if (!env.success) throw new ApiError(400, env.message || 'Failed to create department', env.errors)
}

export async function updateDepartment(id: number, payload: {
  name?: string; description?: string; managerId?: number; clearManager?: boolean
}): Promise<void> {
  const env = await call(`/api/v1/departments/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
  if (!env.success) throw new ApiError(400, env.message || 'Failed to update department', env.errors)
}

export async function deleteDepartment(id: number): Promise<void> {
  const env = await call(`/api/v1/departments/${id}`, { method: 'DELETE' })
  if (!env.success) throw new ApiError(400, env.message || 'Failed to delete department', env.errors)
}

// ===== Employee Management API =====
export interface EmployeeDirectoryEntry {
  id: number
  employeeCode: string
  fullName: string
  email: string
  departmentName: string
  isActive: boolean
}

export async function toggleEmployeeActive(id: number, isActive: boolean): Promise<void> {
  const env = await call(`/api/v1/employees/${id}/toggle-active?isActive=${isActive}`, { method: 'PUT' })
  if (!env.success) throw new ApiError(400, env.message || 'Failed to update employee status', env.errors)
}

export interface CreateEmployeeInput {
  firstName: string
  lastName: string
  email: string
  employeeCode: string
  departmentId: number
  role: 'Employee' | 'Manager' | 'HRAdmin'
  password: string
  dateOfJoining?: string
}

export interface CreatedEmployee {
  id: number
  employeeCode: string
  fullName: string
  email: string
  role: string
}

export async function createEmployee(payload: CreateEmployeeInput): Promise<CreatedEmployee> {
  const env = await call<CreatedEmployee>('/api/v1/employees', { method: 'POST', body: JSON.stringify(payload) })
  if (!env.success || env.data === null) throw new ApiError(400, env.message || 'Failed to create employee', env.errors)
  return env.data
}

// ===== Profile API =====
export interface ProfileDto {
  organizationName?: string
  departmentName?: string
  managerName?: string | null
  dateOfJoining?: string | null
  preferredName?: string | null
  workPhone?: string | null
  workLocation?: string | null
  id: string
  email: string
  firstName?: string
  lastName?: string
  fullName?: string
  employeeCode?: string
  roles: string[]
}

export async function getProfile(): Promise<ProfileDto> {
  return callRaw<ProfileDto>('/api/Auth/me')
}

export interface UpdateProfileRequest {
  preferredName: string
  workPhone: string
  workLocation: string
  firstName: string
  lastName: string
  email: string
}

export async function updateProfile(payload: UpdateProfileRequest): Promise<UpdateProfileRequest & { id: number; fullName: string }> {
  return callRaw('/api/Auth/me', { method: 'PUT', body: JSON.stringify(payload) })
}

// ===== Approval Rules API =====
export interface ApprovalRuleDto {
  id: number; leaveTypeId: number; minDays: number; maxDays: number;
  approverLevel: number; approverRole: string; isAutoEscalate: boolean;
  escalateAfterHours: number; isActive: boolean
}

export async function listApprovalRules(): Promise<ApprovalRuleDto[]> {
  const env = await call<ApprovalRuleDto[]>('/api/v1/approval-rules')
  if (!env.success || env.data === null) throw new ApiError(400, env.message || 'Failed to load approval rules', env.errors)
  return env.data
}

export async function createApprovalRule(payload: {
  leaveTypeId: number; minDays: number; maxDays: number; approverLevel: number;
  approverRole: string; isAutoEscalate: boolean; escalateAfterHours: number
}): Promise<void> {
  const env = await call('/api/v1/approval-rules', { method: 'POST', body: JSON.stringify(payload) })
  if (!env.success) throw new ApiError(400, env.message || 'Failed to create approval rule', env.errors)
}

export async function updateApprovalRule(id: number, payload: {
  minDays?: number; maxDays?: number; approverLevel?: number; approverRole?: string;
  isAutoEscalate?: boolean; escalateAfterHours?: number; isActive?: boolean
}): Promise<void> {
  const env = await call(`/api/v1/approval-rules/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
  if (!env.success) throw new ApiError(400, env.message || 'Failed to update approval rule', env.errors)
}

export async function deleteApprovalRule(id: number): Promise<void> {
  const env = await call(`/api/v1/approval-rules/${id}`, { method: 'DELETE' })
  if (!env.success) throw new ApiError(400, env.message || 'Failed to delete approval rule', env.errors)
}

// ===== Team API =====
export interface TeamMemberBalance {
  leaveTypeId: number
  leaveType: string
  code: string
  allocated: number
  used: number
  remaining: number
}

export interface TeamMember {
  id: number
  employeeCode: string
  fullName: string
  departmentName: string
  isActive: boolean
  balances: TeamMemberBalance[]
}

export async function listTeamMembers(year?: number): Promise<TeamMember[]> {
  const query = year ? `?year=${year}` : ''
  const env = await call<TeamMember[]>(`/api/v1/leave-requests/team${query}`)
  if (!env.success || env.data === null) throw new ApiError(400, env.message || 'Failed to load team members', env.errors)
  return env.data
}

// ===== Leave Type API =====
export type LeaveTypeInput = Omit<LeaveType, 'id'>

export async function createLeaveType(payload: LeaveTypeInput): Promise<LeaveType> {
  const env = await call<LeaveType>('/api/v1/leave-types', { method: 'POST', body: JSON.stringify(payload) })
  if (!env.success || env.data === null) throw new ApiError(400, env.message || 'Failed to create leave type', env.errors)
  return env.data
}

export async function updateLeaveType(id: number, payload: LeaveTypeInput): Promise<LeaveType> {
  const env = await call<LeaveType>(`/api/v1/leave-types/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
  if (!env.success || env.data === null) throw new ApiError(400, env.message || 'Failed to update leave type', env.errors)
  return env.data
}

export async function deleteLeaveType(id: number): Promise<void> {
  const env = await call(`/api/v1/leave-types/${id}`, { method: 'DELETE' })
  if (!env.success) throw new ApiError(400, env.message || 'Failed to delete leave type', env.errors)
}

// ===== Leave Balances API =====
export async function getBalances(year?: number): Promise<LeaveBalance[]> {
  const query = year ? `?year=${year}` : ''
  const env = await call<LeaveBalance[]>(`/api/v1/leave-balances${query}`)
  if (!env.success || env.data === null) throw new ApiError(400, env.message || 'Failed to load balances', env.errors)
  return env.data
}

// ===== Leave Delegates API =====
export interface LeaveDelegateDto {
  id: number; userId: number; userName?: string | null; delegateUserId: number; delegateUserName?: string | null; startDate: string;
  endDate: string; reason: string; isActive: boolean
}

export async function listDelegates(): Promise<LeaveDelegateDto[]> {
  const env = await call<LeaveDelegateDto[]>('/api/v1/delegates')
  if (!env.success || env.data === null) throw new ApiError(400, env.message || 'Failed to load delegates', env.errors)
  return env.data
}

export async function createDelegate(payload: {
  userId: number; delegateUserId: number; startDate: string; endDate: string; reason?: string
}): Promise<void> {
  const env = await call('/api/v1/delegates', { method: 'POST', body: JSON.stringify(payload) })
  if (!env.success) throw new ApiError(400, env.message || 'Failed to create delegate', env.errors)
}

export async function updateDelegate(id: number, payload: {
  startDate?: string; endDate?: string; reason?: string; isActive?: boolean
}): Promise<void> {
  const env = await call(`/api/v1/delegates/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
  if (!env.success) throw new ApiError(400, env.message || 'Failed to update delegate', env.errors)
}

export async function deleteDelegate(id: number): Promise<void> {
  const env = await call(`/api/v1/delegates/${id}`, { method: 'DELETE' })
  if (!env.success) throw new ApiError(400, env.message || 'Failed to delete delegate', env.errors)
}
