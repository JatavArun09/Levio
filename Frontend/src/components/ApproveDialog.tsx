import { postData } from '../api/client'
import type { LeaveRequest } from '../api/types'
import { formatRange, pluralDays } from './format'
import { ConfirmDialog } from './ui'
import { useToast } from './useToast'

export function ApproveDialog({ request, onClose, onApproved }: {
  request: LeaveRequest
  onClose: () => void
  onApproved: (updated: LeaveRequest) => void
}) {
  const toast = useToast()
  const employee = request.employeeName || 'Employee #' + request.userId
  return (
    <ConfirmDialog title="Approve this request?" confirmLabel="Approve request" onClose={onClose}
      onConfirm={async () => {
        const updated = await postData<LeaveRequest>('/api/v1/leave-requests/' + request.id + '/approve')
        toast.success('Request approved', employee + ' · ' + pluralDays(request.numberOfDays))
        window.dispatchEvent(new Event('levio:approvals-changed'))
        onApproved({ ...updated, employeeName: employee })
      }}>
      <p><strong>{employee}</strong> requested {request.leaveType} for {formatRange(request.startDate, request.endDate)}
        {request.isHalfDay && ' (' + request.halfDayType + ')'}.</p>
      <p>Approval moves {pluralDays(request.numberOfDays)} from reserved to used. This decision is final.</p>
    </ConfirmDialog>
  )
}
