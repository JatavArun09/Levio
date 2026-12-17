using Levio.Modules.Identity.Contracts;
using Levio.Modules.Identity.Domain.Entities;
using System;
using System.Collections.Generic;
using System.Text;

namespace Levio.Modules.Identity.Domain.Repositories
{
    public interface IUserRepository
    {
        Task<User?> GetProfileAsync(long userId, CancellationToken ct);
        Task<User?> GetByEmailAsync(string email);
        Task<User?> GetByEmployeeCodeAsync(string employeeCode);
        Task<User?> GetUserWithRolesAsync(long userId);
        Task<IReadOnlyList<EmployeeDirectoryEntry>> GetDirectoryAsync(long organizationId, CancellationToken cancellationToken = default);
        Task AddAsync(User user);
        Task<bool> ExistsByEmailAsync(string email);
        Task<bool> SetActiveAsync(long userId, long organizationId, bool isActive);
        Task UpdateAsync(User user);
    }
}
