using Levio.Modules.LeaveManagement.Domain.Entities;

namespace Levio.Modules.LeaveManagement.Domain.Repositories;

public interface IHolidayRepository
{
    Task<IReadOnlyList<Holiday>> GetForYearAsync(long organizationId, DateOnly yearStart, DateOnly yearEnd, CancellationToken cancellationToken);
    Task<IReadOnlyList<Holiday>> GetBetweenAsync(long organizationId, DateOnly start, DateOnly end, CancellationToken cancellationToken);
    Task<Holiday?> GetByDateAsync(long organizationId, DateOnly date, CancellationToken cancellationToken);
    Task<Holiday?> GetByIdAsync(long id, long organizationId, CancellationToken cancellationToken);
    Task AddAsync(Holiday holiday, CancellationToken cancellationToken);
    void Remove(Holiday holiday);
}
