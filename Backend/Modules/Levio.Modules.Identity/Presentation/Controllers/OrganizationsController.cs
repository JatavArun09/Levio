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
    [Route("api/v1/organizations")]
    [Authorize(Policy = AuthorizationPolicies.RequireHRAdmin)]
    public sealed class OrganizationsController : ControllerBase
    {
        private readonly IRepository<Organization> _organizations;
        private readonly IUnitOfWork _unitOfWork;

        public OrganizationsController(IRepository<Organization> organizations, IUnitOfWork unitOfWork)
        {
            _organizations = organizations;
            _unitOfWork = unitOfWork;
        }

        [HttpGet]
        public async Task<IActionResult> List(CancellationToken ct)
        {
            var orgId = long.Parse(User.FindFirstValue("organizationId")!);
            var org = await _organizations.GetByIdAsync(orgId);
            if (org is null) return NotFound();
            return Ok(new
            {
                id = org.Id,
                name = org.Name,
                code = org.Code,
                plan = org.Plan,
                isActive = org.IsActive,
                maxEmployees = org.MaxEmployees,
                contactEmail = org.ContactEmail,
                contactPhone = org.ContactPhone,
                address = org.Address,
                city = org.City,
                country = org.Country,
                timeZoneId = org.TimeZoneId,
                leaveYearStartMonth = org.LeaveYearStartMonth
            });
        }

        [HttpPut]
        public async Task<IActionResult> Update([FromBody] OrganizationUpdateRequest request, CancellationToken ct)
        {
            var orgId = long.Parse(User.FindFirstValue("organizationId")!);
            var org = await _organizations.GetByIdAsync(orgId);
            if (org is null) return NotFound();

            if (request.Name is not null)
            {
                var name = request.Name.Trim();
                if (name.Length < 2 || name.Length > 150)
                    return BadRequest(new { success = false, message = "Organization name must be 2 to 150 characters.", data = (object?)null, errors = new[] { "Organization name must be 2 to 150 characters." } });
                org.Name = name;
            }
            if (request.ContactEmail is not null)
            {
                var email = request.ContactEmail.Trim();
                if (email.Length > 0 && (email.Length > 255 || !System.Net.Mail.MailAddress.TryCreate(email, out var parsed) || parsed.Address != email || !email.Contains('.')))
                    return BadRequest(new { success = false, message = "Enter a valid contact email.", data = (object?)null, errors = new[] { "Enter a valid contact email." } });
                org.ContactEmail = email.Length == 0 ? null : email;
            }
            if (request.ContactPhone is not null)
                org.ContactPhone = string.IsNullOrWhiteSpace(request.ContactPhone) ? null : request.ContactPhone.Trim();
            if (request.Address is not null)
                org.Address = string.IsNullOrWhiteSpace(request.Address) ? null : request.Address.Trim();
            if (request.City is not null)
                org.City = string.IsNullOrWhiteSpace(request.City) ? null : request.City.Trim();
            if (request.Country is not null)
                org.Country = string.IsNullOrWhiteSpace(request.Country) ? null : request.Country.Trim();
            if (request.TimeZoneId is not null)
            {
                if (!TimeZoneInfo.TryFindSystemTimeZoneById(request.TimeZoneId, out _))
                    return BadRequest(new { success = false, message = "Invalid time zone identifier.", data = (object?)null, errors = new[] { "Invalid time zone identifier." } });
                org.TimeZoneId = request.TimeZoneId;
            }
            if (request.LeaveYearStartMonth is { } month)
            {
                if (month is < 1 or > 12)
                    return BadRequest(new { success = false, message = "Leave year start month must be between 1 and 12.", data = (object?)null, errors = new[] { "Leave year start month must be between 1 and 12." } });
                org.LeaveYearStartMonth = month;
            }
            if (request.MaxEmployees is { } maxEmp)
            {
                if (maxEmp < 1)
                    return BadRequest(new { success = false, message = "Max employees must be at least 1.", data = (object?)null, errors = new[] { "Max employees must be at least 1." } });
                org.MaxEmployees = maxEmp;
            }
            org.UpdatedAt = DateTime.UtcNow;

            _organizations.Update(org);
            await _unitOfWork.SaveChangesAsync(ct);
            return Ok(new { success = true, message = "Organization updated." });
        }
    }

    public sealed record OrganizationUpdateRequest(string? Name, string? ContactEmail, string? ContactPhone, string? Address, string? City, string? Country, string? TimeZoneId, int? LeaveYearStartMonth, int? MaxEmployees);
}
