using Levio.Modules.Identity.Contracts;
using Levio.Modules.LeaveManagement.Domain.Entities;
using Levio.Modules.LeaveManagement.Domain.Repositories;
using Levio.SharedKernel.Persistence;
using Levio.SharedKernel.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace Levio.Modules.LeaveManagement.Presentation
{
    [ApiController]
    [Route("api/v1/delegates")]
    [Authorize(Policy = AuthorizationPolicies.RequireManager)]
    public sealed class LeaveDelegatesController : ControllerBase
    {
        private readonly IRepository<LeaveDelegate> _delegates;
        private readonly IUnitOfWork _unitOfWork;
        private readonly IEmployeeDirectory _employees;

        public LeaveDelegatesController(IRepository<LeaveDelegate> delegates, IUnitOfWork unitOfWork, IEmployeeDirectory employees)
        {
            _delegates = delegates;
            _unitOfWork = unitOfWork;
            _employees = employees;
        }

        [HttpGet]
        public async Task<IActionResult> List(CancellationToken ct)
        {
            var orgId = long.Parse(User.FindFirstValue("organizationId")!);
            var userId = long.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub")!);
            var isHr = User.IsInRole("HRAdmin");

            var query = await _delegates.FindAsync(d => d.OrganizationId == orgId && !d.IsDeleted
                && (isHr || d.UserId == userId || d.DelegateUserId == userId));

            var directory = await _employees.GetDirectoryAsync(orgId, ct);
            var names = directory.ToDictionary(e => e.Id, e => e.FullName);

            var data = query.Select(d => new
            {
                id = d.Id,
                userId = d.UserId,
                userName = names.GetValueOrDefault(d.UserId),
                delegateUserId = d.DelegateUserId,
                delegateUserName = names.GetValueOrDefault(d.DelegateUserId),
                startDate = d.StartDate,
                endDate = d.EndDate,
                reason = d.Reason,
                isActive = d.IsActive
            }).ToList();
            return Ok(data);
        }

        [HttpPost]
        public async Task<IActionResult> Create([FromBody] LeaveDelegateCreateRequest request, CancellationToken ct)
        {
            var orgId = long.Parse(User.FindFirstValue("organizationId")!);
            var userId = long.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub")!);
            var isHr = User.IsInRole("HRAdmin");

            if (request.StartDate == default || request.EndDate < request.StartDate)
                return BadRequest(new { success = false, message = "End date must be on or after the start date.", data = (object?)null, errors = new[] { "End date must be on or after the start date." } });

            var reason = (request.Reason ?? string.Empty).Trim();
            if (reason.Length > 500 || reason.Contains('<') || reason.Contains('>'))
                return BadRequest(new { success = false, message = "Reason must be plain text (max 500 characters).", data = (object?)null, errors = new[] { "Reason must be plain text (max 500 characters)." } });

            var targetUserId = isHr ? request.UserId : userId;
            if (targetUserId == request.DelegateUserId)
                return BadRequest(new { success = false, message = "Cannot delegate to yourself.", data = (object?)null, errors = new[] { "Cannot delegate to yourself." } });

            // Both principals must belong to the caller's organization.
            var delegateUser = await _employees.GetAsync(request.DelegateUserId, ct);
            if (delegateUser is null || delegateUser.OrganizationId != orgId || !delegateUser.IsActive || !delegateUser.CanApprove)
                return BadRequest(new { success = false, message = "Select an active manager or HR administrator as the delegate.", data = (object?)null, errors = new[] { "Select an active manager or HR administrator as the delegate." } });
            if (isHr)
            {
                var targetUser = await _employees.GetAsync(targetUserId, ct);
                if (targetUser is null || targetUser.OrganizationId != orgId || !targetUser.IsActive || !targetUser.CanApprove)
                    return BadRequest(new { success = false, message = "User was not found in this organization.", data = (object?)null, errors = new[] { "User was not found in this organization." } });
            }

            if (await Overlaps(orgId, targetUserId, request.DelegateUserId, request.StartDate, request.EndDate, 0))
                return Conflict(new { message = "This delegate already covers part of the selected period." });

            var del = new LeaveDelegate
            {
                OrganizationId = orgId,
                UserId = targetUserId,
                DelegateUserId = request.DelegateUserId,
                StartDate = request.StartDate,
                EndDate = request.EndDate,
                Reason = reason,
                IsActive = true,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            await _delegates.AddAsync(del);
            await _unitOfWork.SaveChangesAsync(ct);
            return CreatedAtAction(nameof(List), new { id = del.Id });
        }

        [HttpPut("{id:long}")]
        public async Task<IActionResult> Update(long id, [FromBody] LeaveDelegateUpdateRequest request, CancellationToken ct)
        {
            var orgId = long.Parse(User.FindFirstValue("organizationId")!);
            var userId = long.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub")!);
            var isHr = User.IsInRole("HRAdmin");

            var del = await _delegates.GetByIdAsync(id);
            if (del is null || del.OrganizationId != orgId || del.IsDeleted) return NotFound();
            if (!isHr && del.UserId != userId) return Forbid();

            var newStart = request.StartDate ?? del.StartDate;
            var newEnd = request.EndDate ?? del.EndDate;
            if (newStart == default || newEnd < newStart)
                return BadRequest(new { success = false, message = "End date must be on or after the start date.", data = (object?)null, errors = new[] { "End date must be on or after the start date." } });

            if ((request.IsActive ?? del.IsActive) && await Overlaps(orgId, del.UserId, del.DelegateUserId, newStart, newEnd, id))
                return Conflict(new { message = "This delegate already covers part of the selected period." });

            if (request.Reason is not null)
            {
                var reason = request.Reason.Trim();
                if (reason.Length > 500 || reason.Contains('<') || reason.Contains('>'))
                    return BadRequest(new { success = false, message = "Reason must be plain text (max 500 characters).", data = (object?)null, errors = new[] { "Reason must be plain text (max 500 characters)." } });
                del.Reason = reason;
            }

            del.StartDate = newStart;
            del.EndDate = newEnd;
            del.IsActive = request.IsActive ?? del.IsActive;
            del.UpdatedAt = DateTime.UtcNow;

            _delegates.Update(del);
            await _unitOfWork.SaveChangesAsync(ct);
            return Ok(new { success = true });
        }

        private async Task<bool> Overlaps(long orgId, long managerId, long delegateId, DateOnly start, DateOnly end, long excludeId)
            => (await _delegates.FindAsync(d => d.OrganizationId == orgId && d.IsActive && !d.IsDeleted && d.Id != excludeId
                && d.UserId == managerId && d.DelegateUserId == delegateId && d.StartDate <= end && d.EndDate >= start)).Count > 0;

        [HttpDelete("{id:long}")]
        public async Task<IActionResult> Delete(long id, CancellationToken ct)
        {
            var orgId = long.Parse(User.FindFirstValue("organizationId")!);
            var userId = long.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub")!);
            var isHr = User.IsInRole("HRAdmin");

            var del = await _delegates.GetByIdAsync(id);
            if (del is null || del.OrganizationId != orgId || del.IsDeleted) return NotFound();
            if (!isHr && del.UserId != userId) return Forbid();

            del.IsDeleted = true;
            del.UpdatedAt = DateTime.UtcNow;
            _delegates.Update(del);
            await _unitOfWork.SaveChangesAsync(ct);
            return NoContent();
        }
    }

    public sealed record LeaveDelegateCreateRequest(long UserId, long DelegateUserId, DateOnly StartDate, DateOnly EndDate, string? Reason);
    public sealed record LeaveDelegateUpdateRequest(DateOnly? StartDate, DateOnly? EndDate, string? Reason, bool? IsActive);
}
