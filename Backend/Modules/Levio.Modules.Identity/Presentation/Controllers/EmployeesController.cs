using Levio.Modules.Identity.Application.Interfaces;
using Levio.Modules.Identity.Domain.Entities;
using Levio.Modules.Identity.Domain.Repositories;
using Levio.SharedKernel.Persistence;
using Levio.SharedKernel.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;

namespace Levio.Modules.Identity.Presentation.Controllers;

[ApiController]
[Route("api/v1/employees")]
[Authorize(Policy = AuthorizationPolicies.RequireManager)]
public sealed class EmployeesController(
    IUserRepository users,
    IRepository<Role> roles,
    IRepository<Department> departments,
    IPasswordHasher passwordHasher,
    IUnitOfWork unitOfWork) : ControllerBase
{
    private static readonly string[] AllowedRoles = ["Employee", "Manager", "HRAdmin"];

    [HttpGet]
    public async Task<IActionResult> List(CancellationToken cancellationToken)
    {
        var orgId = long.Parse(User.FindFirstValue("organizationId")!);
        var entries = await users.GetDirectoryAsync(orgId, cancellationToken);
        var data = entries.Select(e => new
        {
            id = e.Id,
            employeeCode = e.EmployeeCode,
            fullName = e.FullName,
            email = e.Email,
            departmentName = e.DepartmentName,
            isActive = e.IsActive,
            canApprove = e.CanApprove,
        }).ToList();
        return Ok(new
        {
            success = true,
            message = "Operation completed successfully.",
            data,
            errors = Array.Empty<string>(),
            meta = (object?)null,
        });
    }

    [HttpPost]
    [Authorize(Policy = AuthorizationPolicies.RequireHRAdmin)]
    public async Task<IActionResult> Create([FromBody] EmployeeCreateRequest request, CancellationToken ct)
    {
        var errors = new List<string>();
        var firstName = request.FirstName?.Trim() ?? string.Empty;
        var lastName = request.LastName?.Trim() ?? string.Empty;
        var email = request.Email?.Trim() ?? string.Empty;
        var employeeCode = request.EmployeeCode?.Trim() ?? string.Empty;
        var password = request.Password ?? string.Empty;
        var roleInput = request.Role?.Trim() ?? string.Empty;

        if (firstName.Length < 2 || firstName.Length > 100 || firstName.Contains('<') || firstName.Contains('>'))
            errors.Add("First name must be 2 to 100 plain-text characters.");
        if (lastName.Length < 2 || lastName.Length > 100 || lastName.Contains('<') || lastName.Contains('>'))
            errors.Add("Last name must be 2 to 100 plain-text characters.");
        if (email.Length == 0 || email.Length > 255 || !new EmailAddressAttribute().IsValid(email))
            errors.Add("A valid work email is required.");
        if (employeeCode.Length < 2 || employeeCode.Length > 20 ||
            !employeeCode.All(c => char.IsLetterOrDigit(c) || c is '-' or '_'))
            errors.Add("Employee code must be 2 to 20 letters, digits, dashes or underscores.");
        if (password.Length < 8 || !password.Any(char.IsUpper) || !password.Any(char.IsLower) || !password.Any(char.IsDigit))
            errors.Add("Password must be at least 8 characters and contain an uppercase letter, a lowercase letter and a digit.");
        var role = AllowedRoles.FirstOrDefault(r => string.Equals(r, roleInput, StringComparison.OrdinalIgnoreCase));
        if (role is null)
            errors.Add("Role must be Employee, Manager or HRAdmin.");
        if (request.DepartmentId <= 0)
            errors.Add("A department is required.");
        if (errors.Count > 0)
            return BadRequest(new { success = false, message = "Request validation failed.", data = (object?)null, errors, meta = (object?)null });

        var orgId = long.Parse(User.FindFirstValue("organizationId")!);
        var department = await departments.GetByIdAsync(request.DepartmentId);
        if (department is null || department.IsDeleted || department.OrganizationId != orgId)
            return BadRequest(new { success = false, message = "The selected department does not exist.", data = (object?)null, errors = new[] { "The selected department does not exist." }, meta = (object?)null });

        if (await users.GetByEmailAsync(email) is not null)
            return Conflict(new { success = false, message = "An employee with this email already exists.", data = (object?)null, errors = new[] { "An employee with this email already exists." }, meta = (object?)null });
        if (await users.GetByEmployeeCodeAsync(employeeCode) is not null)
            return Conflict(new { success = false, message = "An employee with this employee code already exists.", data = (object?)null, errors = new[] { "An employee with this employee code already exists." }, meta = (object?)null });

        var roleEntity = (await roles.FindAsync(r => r.Name == role && !r.IsDeleted)).SingleOrDefault();
        if (roleEntity is null)
            return BadRequest(new { success = false, message = "The selected role is not configured.", data = (object?)null, errors = new[] { "The selected role is not configured." }, meta = (object?)null });

        var now = DateTime.UtcNow;
        var user = new User
        {
            EmployeeCode = employeeCode,
            FirstName = firstName,
            LastName = lastName,
            Email = email,
            PasswordHash = passwordHasher.Hash(password),
            IsActive = true,
            DepartmentId = department.Id,
            OrganizationId = orgId,
            DateOfJoining = request.DateOfJoining?.Date ?? now.Date,
            CreatedAt = now,
            UpdatedAt = now,
        };
        user.UserRoles.Add(new UserRole
        {
            RoleId = roleEntity.Id,
            CreatedAt = now,
            UpdatedAt = now,
        });
        user.OrganizationUsers.Add(new OrganizationUser
        {
            OrganizationId = orgId,
            IsPrimary = true,
            JoinedAt = now,
            CreatedAt = now,
            UpdatedAt = now,
        });
        await users.AddAsync(user);
        await unitOfWork.SaveChangesAsync(ct);

        return StatusCode(StatusCodes.Status201Created, new
        {
            success = true,
            message = "Employee created.",
            data = new
            {
                id = user.Id,
                employeeCode = user.EmployeeCode,
                fullName = $"{user.FirstName} {user.LastName}",
                email = user.Email,
                role,
            },
            errors = Array.Empty<string>(),
            meta = (object?)null,
        });
    }

    [HttpPut("{id:long:min(1)}/toggle-active")]
    [Authorize(Policy = AuthorizationPolicies.RequireHRAdmin)]
    public async Task<IActionResult> ToggleActive(long id, [FromQuery] bool isActive, CancellationToken cancellationToken)
    {
        var currentUserId = long.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub"), out var uid) ? uid : 0;
        if (!isActive && id == currentUserId)
            return BadRequest(new { success = false, message = "You cannot deactivate your own account.", data = (object?)null, errors = new[] { "You cannot deactivate your own account." }, meta = (object?)null });
        var orgId = long.Parse(User.FindFirstValue("organizationId")!);
        var found = await users.SetActiveAsync(id, orgId, isActive);
        if (!found) return NotFound(new { success = false, message = "Employee not found.", data = (object?)null, errors = new[] { "Employee not found." }, meta = (object?)null });
        return Ok(new
        {
            success = true,
            message = $"Employee marked as {(isActive ? "active" : "inactive")}.",
            data = new { id, isActive },
            errors = Array.Empty<string>(),
            meta = (object?)null,
        });
    }
}

public sealed record EmployeeCreateRequest(
    string FirstName,
    string LastName,
    string Email,
    string EmployeeCode,
    long DepartmentId,
    string Role,
    string Password,
    DateTime? DateOfJoining);
