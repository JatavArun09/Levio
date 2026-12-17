import test from 'node:test'
import assert from 'node:assert/strict'
import { countLeaveDays, leaveYearOf } from '../src/components/format.ts'

test('leave years respect the start month supplied by the API', () => {
  assert.equal(leaveYearOf('2027-03-31', 4), 2026)
  assert.equal(leaveYearOf('2027-04-01', 4), 2027)
  assert.equal(leaveYearOf('2027-01-01', 1), 2027)
  assert.equal(leaveYearOf('2026-06-30', 7), 2025)
})

test('working and calendar leave count the same dates differently', () => {
  const holidays = new Set(['2026-12-25'])
  assert.equal(countLeaveDays('2026-12-24', '2026-12-28', false, false, holidays), 2)
  assert.equal(countLeaveDays('2026-12-24', '2026-12-28', true, false, holidays), 5)
  assert.equal(countLeaveDays('2026-12-25', '2026-12-25', false, true, holidays), 0)
  assert.equal(countLeaveDays('2026-12-25', '2026-12-25', true, true, holidays), .5)
  assert.equal(countLeaveDays('2026-12-24', '2026-12-28', true, true, holidays), 0)
})
