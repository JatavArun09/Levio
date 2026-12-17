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
    [Route("api/v1/approval-rules")]
    [Authorize(Policy = AuthorizationPolicies.RequireHRAdmin)]
    public sealed class ApprovalRulesController : ControllerBase
    {
        private readonly IRepository<ApprovalRule> _rules;
        private readonly ILeaveTypeRepository _leaveTypes;
        private readonly IUnitOfWork _unitOfWork;

        public ApprovalRulesController(IRepository<ApprovalRule> rules, ILeaveTypeRepository leaveTypes, IUnitOfWork unitOfWork)
        {
            _rules = rules;
            _leaveTypes = leaveTypes;
            _unitOfWork = unitOfWork;
        }

        [HttpGet]
        public async Task<IActionResult> List(CancellationToken ct)
        {
            var orgId = long.Parse(User.FindFirstValue("organizationId")!);
            var list = await _rules.FindAsync(r => r.OrganizationId == orgId && !r.IsDeleted);
            var data = list
                .Select(r => new
                {
                    id = r.Id,
                    leaveTypeId = r.LeaveTypeId,
                    minDays = r.MinDays,
                    maxDays = r.MaxDays,
                    approverLevel = r.ApproverLevel,
                    approverRole = r.ApproverRole,
                    isAutoEscalate = r.IsAutoEscalate,
                    escalateAfterHours = r.EscalateAfterHours,
                    isActive = r.IsActive
                }).ToList();
            return Ok(data);
        }

        [HttpPost]
        public async Task<IActionResult> Create([FromBody] ApprovalRuleCreateRequest request, CancellationToken ct)
        {
            var orgId = long.Parse(User.FindFirstValue("organizationId")!);
            if (request.IsAutoEscalate) return BadRequest(new { message = "Timed escalation is not supported." });
            var validationError = ValidateRule(request.MinDays, request.MaxDays, request.ApproverLevel, request.ApproverRole, request.EscalateAfterHours);
            if (validationError is not null)
                return BadRequest(new { success = false, message = validationError, data = (object?)null, errors = new[] { validationError } });

            var leaveType = await _leaveTypes.GetAsync(request.LeaveTypeId, orgId, ct);
            if (leaveType is null || leaveType.IsDeleted)
                return BadRequest(new { success = false, message = "Leave type not found in this organization.", data = (object?)null, errors = new[] { "Leave type not found in this organization." } });

            var existing = await _rules.FindAsync(r => !r.IsDeleted && r.OrganizationId == orgId && r.LeaveTypeId == request.LeaveTypeId && r.ApproverLevel == request.ApproverLevel);
            if (existing.Count > 0)
                return Conflict(new { success = false, message = $"An approval rule for this leave type at level {request.ApproverLevel} already exists.", data = (object?)null, errors = new[] { $"An approval rule for this leave type at level {request.ApproverLevel} already exists." } });

            var rule = new ApprovalRule
            {
                OrganizationId = orgId,
                LeaveTypeId = request.LeaveTypeId,
                MinDays = request.MinDays,
                MaxDays = request.MaxDays,
                ApproverLevel = request.ApproverLevel,
                ApproverRole = request.ApproverRole.Trim(),
                IsAutoEscalate = request.IsAutoEscalate,
                EscalateAfterHours = request.EscalateAfterHours,
                IsActive = true,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            await _rules.AddAsync(rule);
            await _unitOfWork.SaveChangesAsync(ct);
            return CreatedAtAction(nameof(List), new { id = rule.Id });
        }

        [HttpPut("{id:long}")]
        public async Task<IActionResult> Update(long id, [FromBody] ApprovalRuleUpdateRequest request, CancellationToken ct)
        {
            var orgId = long.Parse(User.FindFirstValue("organizationId")!);
            var rule = await _rules.GetByIdAsync(id);
            if (rule is null || rule.OrganizationId != orgId || rule.IsDeleted) return NotFound();

            if (request.IsAutoEscalate == true) return BadRequest(new { message = "Timed escalation is not supported." });
            var newMin = request.MinDays ?? rule.MinDays;
            var newMax = request.MaxDays ?? rule.MaxDays;
            var newLevel = request.ApproverLevel ?? rule.ApproverLevel;
            var newRole = request.ApproverRole ?? rule.ApproverRole;
            var newEscalate = request.EscalateAfterHours ?? rule.EscalateAfterHours;

            var validationError = ValidateRule(newMin, newMax, newLevel, newRole, newEscalate);
            if (validationError is not null)
                return BadRequest(new { success = false, message = validationError, data = (object?)null, errors = new[] { validationError } });

            if (newLevel != rule.ApproverLevel)
            {
                var duplicate = await _rules.FindAsync(r => !r.IsDeleted && r.OrganizationId == orgId && r.LeaveTypeId == rule.LeaveTypeId && r.ApproverLevel == newLevel && r.Id != id);
                if (duplicate.Count > 0)
                    return Conflict(new { success = false, message = $"An approval rule for this leave type at level {newLevel} already exists.", data = (object?)null, errors = new[] { $"An approval rule for this leave type at level {newLevel} already exists." } });
            }

            rule.MinDays = newMin;
            rule.MaxDays = newMax;
            rule.ApproverLevel = newLevel;
            rule.ApproverRole = newRole.Trim();
            rule.IsAutoEscalate = request.IsAutoEscalate ?? rule.IsAutoEscalate;
            rule.EscalateAfterHours = newEscalate;
            rule.IsActive = request.IsActive ?? rule.IsActive;
            rule.UpdatedAt = DateTime.UtcNow;

            _rules.Update(rule);
            await _unitOfWork.SaveChangesAsync(ct);
            return Ok(new { success = true });
        }

        private static string? ValidateRule(int minDays, int maxDays, int approverLevel, string approverRole, int escalateAfterHours)
        {
            if (minDays < 0) return "Min days must be 0 or greater.";
            if (maxDays < minDays || maxDays < 1 || maxDays > 366) return "Enter a maximum of 1 to 366 days, at least the minimum.";
            if (approverLevel != (approverRole == "HRAdmin" ? 2 : 1)) return "Choose level 1 for managers or level 2 for HR.";
            if (approverRole is not ("Manager" or "HRAdmin")) return "Approver role must be Manager or HRAdmin.";
            if (escalateAfterHours < 1) return "Escalate after hours must be at least 1.";
            return null;
        }

        [HttpDelete("{id:long}")]
        public async Task<IActionResult> Delete(long id, CancellationToken ct)
        {
            var orgId = long.Parse(User.FindFirstValue("organizationId")!);
            var rule = await _rules.GetByIdAsync(id);
            if (rule is null || rule.OrganizationId != orgId || rule.IsDeleted) return NotFound();

            rule.IsDeleted = true;
            rule.UpdatedAt = DateTime.UtcNow;
            _rules.Update(rule);
            await _unitOfWork.SaveChangesAsync(ct);
            return NoContent();
        }
    }

    public sealed record ApprovalRuleCreateRequest(long LeaveTypeId, int MinDays, int MaxDays, int ApproverLevel, string ApproverRole, bool IsAutoEscalate, int EscalateAfterHours);
    public sealed record ApprovalRuleUpdateRequest(int? MinDays, int? MaxDays, int? ApproverLevel, string? ApproverRole, bool? IsAutoEscalate, int? EscalateAfterHours, bool? IsActive);
}
