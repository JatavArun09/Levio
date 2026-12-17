using Levio.Infrastructure.Data;
using Levio.Modules.LeaveManagement.Domain.Entities;
using Levio.Modules.LeaveManagement.Domain.Enums;
using Levio.Modules.LeaveManagement.Domain.Repositories;
using Microsoft.EntityFrameworkCore;

namespace Levio.Infrastructure.LeaveManagement.Repositories;

internal sealed class LeaveRequestRepository(ApplicationDbContext db) : ILeaveRequestRepository
{
    private IQueryable<LeaveRequest> Active(long orgId) => db.LeaveRequests.Where(r => !r.IsDeleted && r.OrganizationId == orgId);

    public Task<long?> GetOwnerIdAsync(long id, long organizationId, CancellationToken ct)
        => Active(organizationId).Where(r => r.Id == id).Select(r => (long?)r.UserId).SingleOrDefaultAsync(ct);

    public Task<LeaveRequest?> GetByIdAsync(long id, long organizationId, CancellationToken ct = default)
        => Active(organizationId).Include(r => r.LeaveType).SingleOrDefaultAsync(r => r.Id == id, ct);

    public Task<List<LeaveRequest>> GetByUserIdAsync(long userId, long organizationId)
        => Active(organizationId).AsNoTracking().Include(r => r.LeaveType)
            .Where(r => r.UserId == userId).OrderByDescending(r => r.CreatedAt).ThenByDescending(r => r.Id).ToListAsync();

    public Task<List<LeaveRequest>> GetPendingRequestsAsync(long organizationId)
        => Active(organizationId).AsNoTracking().Include(r => r.LeaveType)
            .Where(r => r.Status == LeaveStatus.Pending).ToListAsync();

    public async Task<(IReadOnlyList<PendingRequestItem> Items, int TotalCount)> GetPageForApproverAsync(
        long approverId, bool isHrAdmin, long? filterUserId, string? search, long organizationId, DateOnly today, int pageNumber, int pageSize, CancellationToken ct)
    {
        var query =
            from r in Active(organizationId).AsNoTracking()
            join u in db.Users.AsNoTracking() on r.UserId equals u.Id
            join d in db.Departments.AsNoTracking() on u.DepartmentId equals d.Id
            where r.Status == LeaveStatus.Pending
                && u.OrganizationId == organizationId && d.OrganizationId == organizationId
                && r.UserId != approverId
                && (isHrAdmin || (
                    r.ApproverLevel <= 1
                    && (d.ManagerId == approverId
                        || db.LeaveDelegates.Any(del =>
                            !del.IsDeleted && del.IsActive && del.OrganizationId == organizationId
                            && del.DelegateUserId == approverId
                            && del.UserId == d.ManagerId
                            && del.StartDate <= today && today <= del.EndDate))))
                && (!filterUserId.HasValue || r.UserId == filterUserId)
                && (string.IsNullOrEmpty(search) || (u.FirstName + " " + u.LastName).Contains(search)
                    || r.LeaveType.Name.Contains(search) || r.Reason.Contains(search))
            orderby r.CreatedAt, r.Id
            select new { Request = r, Type = r.LeaveType, EmployeeName = u.FirstName + " " + u.LastName };

        var count = await query.CountAsync(ct);
        var rows = await query.Skip((pageNumber - 1) * pageSize).Take(pageSize).ToListAsync(ct);

        var items = rows.Select(x =>
        {
            x.Request.LeaveType = x.Type;
            return new PendingRequestItem(x.Request, x.EmployeeName);
        }).ToList();
        return (items, count);
    }

    public async Task<(IReadOnlyList<LeaveRequest> Items, int TotalCount)> GetPageAsync(long userId, long organizationId, int pageNumber,
        int pageSize, LeaveStatus? status, CancellationToken ct)
    {
        var query = Active(organizationId).AsNoTracking().Where(r => r.UserId == userId);
        if (status.HasValue) query = query.Where(r => r.Status == status.Value);
        var count = await query.CountAsync(ct);
        var items = await query.Include(r => r.LeaveType).OrderByDescending(r => r.CreatedAt).ThenByDescending(r => r.Id)
            .Skip((pageNumber - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        return (items, count);
    }

    public Task<bool> HasOverlapAsync(long userId, long organizationId, DateOnly startDate, DateOnly endDate, bool isHalfDay,
        HalfDayType? halfDayType, long? excludingId, CancellationToken ct)
        => Active(organizationId).AnyAsync(r => r.UserId == userId && (r.Status == LeaveStatus.Pending || r.Status == LeaveStatus.Approved)
            && (!excludingId.HasValue || r.Id != excludingId.Value) && r.StartDate <= endDate && r.EndDate >= startDate
            && (!isHalfDay || !r.IsHalfDay || r.HalfDayType == halfDayType), ct);

    public async Task<IReadOnlyDictionary<long, decimal>> GetPendingDaysAsync(long userId, long organizationId, DateOnly yearStart,
        DateOnly yearEnd, CancellationToken ct) => await Active(organizationId).AsNoTracking()
        .Where(r => r.UserId == userId && r.Status == LeaveStatus.Pending && r.StartDate >= yearStart && r.StartDate < yearEnd)
        .GroupBy(r => r.LeaveTypeId).Select(g => new { Type = g.Key, Days = g.Sum(r => r.NumberOfDays) })
        .ToDictionaryAsync(x => x.Type, x => x.Days, ct);

    public async Task AddAsync(LeaveRequest request, CancellationToken ct) => await db.LeaveRequests.AddAsync(request, ct);
}
