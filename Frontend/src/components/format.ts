export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function formatDate(iso: string): string {
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso)
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateShort(iso: string): string {
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso)
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
}

export function formatRange(start: string, end: string): string {
  if (start === end) return formatDate(start)
  const s = new Date(`${start}T00:00:00`)
  const e = new Date(`${end}T00:00:00`)
  if (s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth()) {
    return `${s.toLocaleDateString('en-GB', { day: 'numeric' })} – ${formatDate(end)}`
  }
  return `${formatDate(start)} – ${formatDate(end)}`
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ' · ' +
    d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

export function leaveYearOf(iso: string, startMonth: number): number {
  const [year, month] = iso.split('-').map(Number)
  return month >= startMonth ? year : year - 1
}

export function pluralDays(n: number): string {
  return `${n} ${n === 1 ? 'day' : 'days'}`
}

export function countLeaveDays(
  startDate: string,
  endDate: string,
  countCalendarDays: boolean,
  isHalfDay: boolean,
  holidayDates: ReadonlySet<string>,
): number {
  if (!startDate || !endDate || endDate < startDate) return 0
  const start = new Date(`${startDate}T00:00:00Z`)
  const end = new Date(`${endDate}T00:00:00Z`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0
  if (isHalfDay && startDate !== endDate) return 0
  let days = 0
  for (let ms = start.getTime(); ms <= end.getTime(); ms += 86_400_000) {
    const cur = new Date(ms)
    const iso = `${cur.getUTCFullYear()}-${String(cur.getUTCMonth() + 1).padStart(2, '0')}-${String(cur.getUTCDate()).padStart(2, '0')}`
    const dow = cur.getUTCDay()
    if (countCalendarDays || (dow !== 0 && dow !== 6 && !holidayDates.has(iso))) {
      days++
    }
  }
  return isHalfDay ? days / 2 : days
}

export function leaveCodeOf(r: { leaveTypeCode?: string; leaveType: string }): string {
  if (r.leaveTypeCode) return r.leaveTypeCode
  if (r.leaveType.includes('Casual')) return 'CL'
  if (r.leaveType.includes('Sick')) return 'SL'
  if (r.leaveType.includes('Earned')) return 'EL'
  return r.leaveType.includes('Work From Home') ? 'WFH' : ''
}
