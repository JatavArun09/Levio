import { useOutletContext } from 'react-router-dom'
import { leaveYearOf } from './format'

export interface CalendarSettings {
  today: string
  yearStartMonth: number
  configuredHolidays: string[]
}

export function useCalendar() {
  const settings = useOutletContext<CalendarSettings>()
  return { ...settings, currentYear: leaveYearOf(settings.today, settings.yearStartMonth) }
}
