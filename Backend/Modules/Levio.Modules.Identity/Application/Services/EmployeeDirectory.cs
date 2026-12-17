using Levio.Modules.Identity.Contracts;
using Levio.Modules.Identity.Domain.Entities;
using Levio.Modules.Identity.Domain.Repositories;
using Levio.SharedKernel.Persistence;

namespace Levio.Modules.Identity.Application.Services;

internal sealed class EmployeeDirectory(IUserRepository users, IRepository<Department> departments) : IEmployeeDirectory
{
    public async Task<EmployeeInfo?> GetAsync(long userId, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var user = await users.GetUserWithRolesAsync(userId);
        if (user is null) return null;
        var department = await departments.GetByIdAsync(user.DepartmentId);
        return new EmployeeInfo(user.Id, user.IsActive && !user.IsDeleted && department is { IsDeleted: false } && department.OrganizationId == user.OrganizationId,
            user.DepartmentId, department?.ManagerId, user.OrganizationId, $"{user.FirstName} {user.LastName}".Trim(),
            user.UserRoles.Any(r => !r.IsDeleted && !r.Role.IsDeleted && r.Role.Name is "Manager" or "HRAdmin"));
    }

    public Task<IReadOnlyList<EmployeeDirectoryEntry>> GetDirectoryAsync(long organizationId, CancellationToken cancellationToken = default)
        => users.GetDirectoryAsync(organizationId, cancellationToken);
}
