using Levio.Modules.LeaveManagement.Domain.Entities;

namespace Levio.Modules.LeaveManagement.Domain.Repositories;

public interface ILeaveBalanceRepository
{
    Task<LeaveBalance?> GetAsync(long userId, long organizationId, long leaveTypeId, int year, CancellationToken cancellationToken);
    Task<IReadOnlyList<LeaveBalance>> GetForYearAsync(long userId, long organizationId, int year, CancellationToken cancellationToken);
    Task<IReadOnlyList<LeaveBalance>> GetTeamForYearAsync(long[] userIds, long organizationId, int year, CancellationToken cancellationToken);
    Task AddAsync(LeaveBalance balance, CancellationToken cancellationToken);
}

public interface ILeaveTypeRepository
{
    Task<LeaveType?> GetAsync(long id, long organizationId, CancellationToken cancellationToken);
    Task<IReadOnlyList<LeaveType>> GetActiveAsync(long organizationId, CancellationToken cancellationToken);
    Task<IReadOnlyList<LeaveType>> GetAllAsync(long organizationId, CancellationToken cancellationToken);
    Task AddAsync(LeaveType leaveType, CancellationToken cancellationToken);
}

public interface ILeaveWriteScope
{
    Task<T> ExecuteAsync<T>(long userId, Func<CancellationToken, Task<T>> operation, CancellationToken cancellationToken);
}
