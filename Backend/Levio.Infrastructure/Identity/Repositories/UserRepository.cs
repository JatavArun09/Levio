using Levio.Modules.Identity.Domain.Entities;
using Levio.Modules.Identity.Domain.Repositories;
using Levio.Modules.Identity.Contracts;
using Levio.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;


namespace Levio.Infrastructure.Identity.Repositories
{
    public class UserRepository : IUserRepository
    {
        private readonly ApplicationDbContext Context;

        public UserRepository(ApplicationDbContext context) { 
        Context = context;
        }

        
        public Task<User?> GetProfileAsync(long userId, CancellationToken ct)
            => Context.Users.AsNoTracking().Include(u => u.Organization)
                .Include(u => u.Department).ThenInclude(d => d.Manager)
                .SingleOrDefaultAsync(u => u.Id == userId && !u.IsDeleted && u.IsActive &&
                    u.Department.OrganizationId == u.OrganizationId, ct);

        public async Task<User?> GetByEmailAsync(string email)
        {
            return await Context.Users.FirstOrDefaultAsync(u => u.Email == email && !u.IsDeleted);
        }

        public async Task<User?> GetByEmployeeCodeAsync(string employeeCode)
        {
            return await Context.Users.FirstOrDefaultAsync(u => u.EmployeeCode == employeeCode && !u.IsDeleted);
        }

        public async Task<User?> GetUserWithRolesAsync(long userId)
        {
            return await Context.Users.Include(x => x.UserRoles)
                .ThenInclude(ur => ur.Role)
                .FirstOrDefaultAsync(u => u.Id == userId && !u.IsDeleted);
        }

        public async Task AddAsync(User user)
        {
            await Context.Users.AddAsync(user);
        }

        public async Task<bool> ExistsByEmailAsync(string email)
        {
            return await Context.Users.AnyAsync(u => u.Email == email && !u.IsDeleted);
        }

        public async Task<bool> SetActiveAsync(long userId, long organizationId, bool isActive)
        {
            var user = await Context.Users.FirstOrDefaultAsync(u => u.Id == userId && u.OrganizationId == organizationId && !u.IsDeleted);
            if (user is null) return false;
            user.IsActive = isActive;
            user.UpdatedAt = DateTime.UtcNow;
            if (!isActive)
            {
                var sessions = await Context.RefreshTokens
                    .Where(t => t.UserId == userId && !t.IsRevoked && t.ExpiresAt > user.UpdatedAt)
                    .ToListAsync();
                foreach (var session in sessions)
                {
                    session.IsRevoked = true;
                    session.RevokedAt = user.UpdatedAt;
                }
            }
            await Context.SaveChangesAsync();
            return true;
        }

        public async Task UpdateAsync(User user)
        {
            if (Context.Entry(user).State == EntityState.Detached) Context.Users.Update(user);
            await Context.SaveChangesAsync();
        }

        public async Task<IReadOnlyList<EmployeeDirectoryEntry>> GetDirectoryAsync(long organizationId, CancellationToken cancellationToken = default)
        {
            return await (
                from u in Context.Users.AsNoTracking()
                where u.OrganizationId == organizationId && !u.IsDeleted
                join d in Context.Departments.AsNoTracking().Where(d => d.OrganizationId == organizationId && !d.IsDeleted) on u.DepartmentId equals d.Id into deptGroup
                from dept in deptGroup.DefaultIfEmpty()
                orderby u.FirstName, u.LastName
                select new EmployeeDirectoryEntry(
                    u.Id,
                    u.EmployeeCode,
                    u.FirstName + " " + u.LastName,
                    u.Email,
                    dept != null ? dept.Name : string.Empty,
                    u.IsActive,
                    dept != null ? dept.ManagerId : null,
                    u.UserRoles.Any(r => !r.IsDeleted && !r.Role.IsDeleted && (r.Role.Name == "Manager" || r.Role.Name == "HRAdmin"))))
                .ToListAsync(cancellationToken);
        }
    }
}
