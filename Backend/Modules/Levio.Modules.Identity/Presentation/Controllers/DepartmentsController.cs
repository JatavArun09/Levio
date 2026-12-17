using Levio.Modules.Identity.Application.Interfaces;
using Levio.Modules.Identity.Domain.Entities;
using Levio.Modules.Identity.Domain.Repositories;
using Levio.SharedKernel.Persistence;
using Levio.SharedKernel.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace Levio.Modules.Identity.Presentation.Controllers
{
    [ApiController]
    [Route("api/v1/departments")]
    [Authorize(Policy = AuthorizationPolicies.RequireHRAdmin)]
    public sealed class DepartmentsController : ControllerBase
    {
        private readonly IRepository<Department> _departments;
        private readonly IRepository<User> _users;
        private readonly IUnitOfWork _unitOfWork;

        public DepartmentsController(IRepository<Department> departments, IRepository<User> users, IUnitOfWork unitOfWork)
        {
            _departments = departments;
            _users = users;
            _unitOfWork = unitOfWork;
        }

        [HttpGet]
        public async Task<IActionResult> List(CancellationToken ct)
        {
            var orgId = long.Parse(User.FindFirstValue("organizationId")!);
            // Project in the query so Manager/Users are joined in SQL — GetAllAsync
            // materializes without includes, leaving managerName null and count 0.
            // Identity module has no EF package, so enumerate synchronously via Query().
            var data = await Task.Run(() => _departments.Query()
                .Where(d => d.OrganizationId == orgId && !d.IsDeleted)
                .Select(d => new
                {
                    id = d.Id,
                    name = d.Name,
                    description = d.Description,
                    managerId = d.ManagerId,
                    managerName = d.Manager != null ? d.Manager.FirstName + " " + d.Manager.LastName : null,
                    employeeCount = d.Users.Count(u => !u.IsDeleted)
                })
                .ToList(), ct);
            return Ok(data);
        }

        [HttpPost]
        public async Task<IActionResult> Create([FromBody] DepartmentCreateRequest request, CancellationToken ct)
        {
            var orgId = long.Parse(User.FindFirstValue("organizationId")!);
            var name = request.Name?.Trim() ?? string.Empty;
            if (name.Length < 2 || name.Length > 150 || name.Contains('<') || name.Contains('>'))
                return BadRequest(new { success = false, message = "Department name must be 2 to 150 plain-text characters.", data = (object?)null, errors = new[] { "Department name must be 2 to 150 plain-text characters." } });

            var duplicate = _departments.Query().Any(d => d.OrganizationId == orgId && !d.IsDeleted && d.Name.ToLower() == name.ToLower());
            if (duplicate)
                return Conflict(new { success = false, message = "A department with this name already exists.", data = (object?)null, errors = new[] { "A department with this name already exists." } });

            if (request.ManagerId is { } managerId)
            {
                var managerExists = _users.Query()
                    .Any(u => u.Id == managerId && u.OrganizationId == orgId && u.IsActive && !u.IsDeleted
                        && u.UserRoles.Any(r => !r.IsDeleted && !r.Role.IsDeleted && (r.Role.Name == "Manager" || r.Role.Name == "HRAdmin")));
                if (!managerExists)
                    return BadRequest(new { success = false, message = "Select an active manager or HR administrator in this organization.", data = (object?)null, errors = new[] { "Select an active manager or HR administrator in this organization." } });
            }
            var dept = new Department
            {
                Name = name,
                Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim(),
                OrganizationId = orgId,
                ManagerId = request.ManagerId,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            await _departments.AddAsync(dept);
            await _unitOfWork.SaveChangesAsync(ct);
            return CreatedAtAction(nameof(List), new { id = dept.Id, name = dept.Name });
        }

        [HttpPut("{id:long}")]
        public async Task<IActionResult> Update(long id, [FromBody] DepartmentUpdateRequest request, CancellationToken ct)
        {
            var orgId = long.Parse(User.FindFirstValue("organizationId")!);
            var dept = await _departments.GetByIdAsync(id);
            if (dept is null || dept.OrganizationId != orgId || dept.IsDeleted) return NotFound();

            if (request.Name is not null)
            {
                var name = request.Name.Trim();
                if (name.Length < 2 || name.Length > 150 || name.Contains('<') || name.Contains('>'))
                    return BadRequest(new { success = false, message = "Department name must be 2 to 150 plain-text characters.", data = (object?)null, errors = new[] { "Department name must be 2 to 150 plain-text characters." } });
                var duplicate = _departments.Query().Any(d => d.OrganizationId == orgId && !d.IsDeleted && d.Id != id && d.Name.ToLower() == name.ToLower());
                if (duplicate)
                    return Conflict(new { success = false, message = "A department with this name already exists.", data = (object?)null, errors = new[] { "A department with this name already exists." } });
                dept.Name = name;
            }
            if (request.Description is not null)
                dept.Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();

            if (request.ClearManager)
            {
                dept.ManagerId = null;
            }
            else if (request.ManagerId is { } managerId)
            {
                var managerExists = _users.Query()
                    .Any(u => u.Id == managerId && u.OrganizationId == orgId && u.IsActive && !u.IsDeleted
                        && u.UserRoles.Any(r => !r.IsDeleted && !r.Role.IsDeleted && (r.Role.Name == "Manager" || r.Role.Name == "HRAdmin")));
                if (!managerExists)
                    return BadRequest(new { success = false, message = "Select an active manager or HR administrator in this organization.", data = (object?)null, errors = new[] { "Select an active manager or HR administrator in this organization." } });
                dept.ManagerId = managerId;
            }
            dept.UpdatedAt = DateTime.UtcNow;

            _departments.Update(dept);
            await _unitOfWork.SaveChangesAsync(ct);
            return Ok(new { success = true });
        }

        [HttpDelete("{id:long}")]
        public async Task<IActionResult> Delete(long id, CancellationToken ct)
        {
            var orgId = long.Parse(User.FindFirstValue("organizationId")!);
            var dept = await _departments.GetByIdAsync(id);
            if (dept is null || dept.OrganizationId != orgId || dept.IsDeleted) return NotFound();

            if (_users.Query().Any(u => u.DepartmentId == id && !u.IsDeleted))
                return Conflict(new { success = false, message = "Reassign or remove employees from this department before deleting it.", data = (object?)null, errors = new[] { "Reassign or remove employees from this department before deleting it." } });

            dept.IsDeleted = true;
            dept.UpdatedAt = DateTime.UtcNow;
            _departments.Update(dept);
            await _unitOfWork.SaveChangesAsync(ct);
            return NoContent();
        }
    }

    public sealed record DepartmentCreateRequest(string Name, string? Description, long? ManagerId);
    public sealed record DepartmentUpdateRequest(string? Name, string? Description, long? ManagerId, bool ClearManager = false);
}
