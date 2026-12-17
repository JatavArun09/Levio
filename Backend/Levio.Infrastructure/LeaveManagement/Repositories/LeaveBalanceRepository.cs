using Levio.Infrastructure.Data;
using Levio.Modules.LeaveManagement.Domain.Entities;
using Levio.Modules.LeaveManagement.Domain.Repositories;
using Microsoft.EntityFrameworkCore;

namespace Levio.Infrastructure.LeaveManagement.Repositories;

internal sealed class LeaveBalanceRepository(ApplicationDbContext db) : ILeaveBalanceRepository
{
    public Task<LeaveBalance?> GetAsync(long userId, long organizationId, long leaveTypeId, int year, CancellationToken ct)
        => db.LeaveBalances.SingleOrDefaultAsync(b => !b.IsDeleted && b.UserId == userId && b.OrganizationId == organizationId && b.LeaveTypeId == leaveTypeId && b.Year == year, ct);

    public async Task<IReadOnlyList<LeaveBalance>> GetForYearAsync(long userId, long organizationId, int year, CancellationToken ct)
        => await db.LeaveBalances.AsNoTracking().Where(b => !b.IsDeleted && b.UserId == userId && b.OrganizationId == organizationId && b.Year == year).ToListAsync(ct);

    public async Task<IReadOnlyList<LeaveBalance>> GetTeamForYearAsync(long[] userIds, long organizationId, int year, CancellationToken ct)
    {
        var result = new List<LeaveBalance>();
        // Keep parameter lists bounded even for large HR directories.
        foreach (var batch in userIds.Chunk(500))
        {
            result.AddRange(await db.LeaveBalances.AsNoTracking()
                .Where(b => !b.IsDeleted && b.OrganizationId == organizationId && b.Year == year && batch.Contains(b.UserId))
                .ToListAsync(ct));
        }
        return result;
    }

    public async Task AddAsync(LeaveBalance balance, CancellationToken ct) => await db.LeaveBalances.AddAsync(balance, ct);
}

internal sealed class LeaveTypeRepository(ApplicationDbContext db) : ILeaveTypeRepository
{
    public Task<LeaveType?> GetAsync(long id, long organizationId, CancellationToken ct)
        => db.LeaveTypes.SingleOrDefaultAsync(t => !t.IsDeleted && t.Id == id && t.OrganizationId == organizationId, ct);

    public async Task<IReadOnlyList<LeaveType>> GetActiveAsync(long organizationId, CancellationToken ct)
        => await db.LeaveTypes.AsNoTracking().Where(t => !t.IsDeleted && t.IsActive && t.OrganizationId == organizationId).OrderBy(t => t.Id).ToListAsync(ct);

    public async Task<IReadOnlyList<LeaveType>> GetAllAsync(long organizationId, CancellationToken ct)
        => await db.LeaveTypes.AsNoTracking().Where(t => !t.IsDeleted && t.OrganizationId == organizationId).OrderBy(t => t.Id).ToListAsync(ct);

    public async Task AddAsync(LeaveType leaveType, CancellationToken ct) => await db.LeaveTypes.AddAsync(leaveType, ct);
}
