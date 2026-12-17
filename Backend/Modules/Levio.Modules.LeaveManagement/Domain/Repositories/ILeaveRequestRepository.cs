using Levio.Modules.LeaveManagement.Domain.Entities;
using Levio.Modules.LeaveManagement.Domain.Enums;


namespace Levio.Modules.LeaveManagement.Domain.Repositories
{
    public sealed record PendingRequestItem(LeaveRequest Request, string EmployeeName);

    public interface ILeaveRequestRepository
    {
        Task<long?> GetOwnerIdAsync(long id, long organizationId, CancellationToken cancellationToken);
        Task<LeaveRequest?> GetByIdAsync(long id, long organizationId, CancellationToken cancellationToken = default);
        Task<List<LeaveRequest>> GetByUserIdAsync(long userId, long organizationId);
        Task<List<LeaveRequest>> GetPendingRequestsAsync(long organizationId);
        Task<(IReadOnlyList<LeaveRequest> Items, int TotalCount)> GetPageAsync(long userId, long organizationId, int pageNumber,
            int pageSize, LeaveStatus? status, CancellationToken cancellationToken);
        Task<(IReadOnlyList<PendingRequestItem> Items, int TotalCount)> GetPageForApproverAsync(long approverId, bool isHrAdmin,
            long? filterUserId, string? search, long organizationId, DateOnly today, int pageNumber, int pageSize, CancellationToken cancellationToken);
        Task<bool> HasOverlapAsync(long userId, long organizationId, DateOnly startDate, DateOnly endDate, bool isHalfDay,
            HalfDayType? halfDayType, long? excludingId, CancellationToken cancellationToken);
        Task<IReadOnlyDictionary<long, decimal>> GetPendingDaysAsync(long userId, long organizationId, DateOnly yearStart,
            DateOnly yearEnd, CancellationToken cancellationToken);
        Task AddAsync(LeaveRequest request, CancellationToken cancellationToken);
    }
}
