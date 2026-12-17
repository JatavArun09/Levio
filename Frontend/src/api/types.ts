export interface PageMeta {
  pageNumber: number
  pageSize: number
  totalCount: number
  totalPages: number
}

export interface Envelope<T> {
  success: boolean
  message: string
  data: T | null
  errors: string[]
  meta: PageMeta | null
}

export interface AuthUser {
  preferredName?: string | null
  id: number
  fullName: string
  email: string
  employeeCode: string
  roles: string[]
}

export interface LoginResponse {
  accessToken: string
  expiresAt: string
  user: AuthUser
}

export interface MeResponse {
  preferredName?: string | null
  id: number
  email: string
  firstName?: string
  lastName?: string
  fullName?: string
  employeeCode?: string
  roles: string[]
}

export type LeaveStatus = 'Draft' | 'Pending' | 'Approved' | 'Rejected' | 'Cancelled'
export type HalfDayType = 'AM' | 'PM'

export interface LeaveType {
  id: number
  name: string
  code: string
  defaultDaysPerYear: number
  isActive: boolean
  allowHalfDay: boolean
  countCalendarDays: boolean
  maxDaysPerRequest: number
  noticeDays: number
}

export interface LeaveBalance {
  leaveTypeId: number
  leaveType: string
  code: string
  year: number
  allocatedDays: number
  usedDays: number
  pendingDays: number
  availableDays: number
}

export interface LeaveRequest {
  id: number
  userId: number
  leaveTypeId: number
  leaveType: string
  startDate: string
  endDate: string
  numberOfDays: number
  isHalfDay: boolean
  halfDayType: HalfDayType | null
  reason: string
  status: LeaveStatus
  appliedAt: string
  rejectionComment: string | null
  employeeName: string | null
  approvedAt: string | null
  approvedByUserId: number | null
  approverLevel?: number
  leaveTypeCode?: string
}

export interface LeaveRequestInput {
  leaveTypeId: number
  startDate: string
  endDate: string
  isHalfDay: boolean
  halfDayType: HalfDayType | null
  reason: string
  saveAsDraft: boolean
}

export interface Holiday {
  id: number
  date: string
  name: string
}

export interface EmployeeOption {
  canApprove: boolean
  id: number
  employeeCode: string
  fullName: string
  email: string
  departmentName: string
  isActive: boolean
}
