using Levio.Infrastructure.Data;
using Levio.Modules.LeaveManagement.Domain.Entities;
using Levio.Modules.LeaveManagement.Domain.Repositories;
using Microsoft.EntityFrameworkCore;

namespace Levio.Infrastructure.LeaveManagement.Repositories;

internal sealed class HolidayRepository(ApplicationDbContext db) : IHolidayRepository
{
    private IQueryable<Holiday> Active(long orgId) => db.Holidays.Where(h => !h.IsDeleted && h.OrganizationId == orgId);

    public async Task<IReadOnlyList<Holiday>> GetForYearAsync(long organizationId, DateOnly yearStart, DateOnly yearEnd, CancellationToken ct)
        => await Active(organizationId).AsNoTracking().Where(h => h.Date >= yearStart && h.Date < yearEnd)
            .OrderBy(h => h.Date).ToListAsync(ct);

    public async Task<IReadOnlyList<Holiday>> GetBetweenAsync(long organizationId, DateOnly start, DateOnly end, CancellationToken ct)
        => await Active(organizationId).AsNoTracking().Where(h => h.Date >= start && h.Date <= end)
            .OrderBy(h => h.Date).ToListAsync(ct);

    public Task<Holiday?> GetByDateAsync(long organizationId, DateOnly date, CancellationToken ct)
        => Active(organizationId).SingleOrDefaultAsync(h => h.Date == date, ct);

    public Task<Holiday?> GetByIdAsync(long id, long organizationId, CancellationToken ct)
        => Active(organizationId).SingleOrDefaultAsync(h => h.Id == id, ct);

    public async Task AddAsync(Holiday holiday, CancellationToken ct) => await db.Holidays.AddAsync(holiday, ct);

    public void Remove(Holiday holiday) => db.Holidays.Remove(holiday);
}
