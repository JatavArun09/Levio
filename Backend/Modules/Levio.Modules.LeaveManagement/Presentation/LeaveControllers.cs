using System.Security.Claims;
using Levio.Modules.LeaveManagement.Application;
using Levio.Modules.LeaveManagement.Domain.Enums;
using Levio.SharedKernel.Security;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Levio.Modules.LeaveManagement.Presentation;

[ApiController]
[Authorize(Policy = AuthorizationPolicies.RequireEmployee)]
public abstract class LeaveControllerBase : ControllerBase
{
    protected LeaveActor Actor => long.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? User.FindFirstValue("sub"), out var id) && id > 0
        ? new LeaveActor(id, User.IsInRole("Manager"), User.IsInRole("HRAdmin"),
            long.TryParse(User.FindFirstValue("organizationId"), out var orgId) && orgId > 0 ? orgId : 0)
        : throw new UnauthorizedAccessException("A valid employee identity is required.");
}

[Route("api/v1/leave-requests")]
public sealed class LeaveRequestsController(ISender sender) : LeaveControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List([FromQuery] int pageNumber = 1, [FromQuery] int pageSize = 10,
        [FromQuery] LeaveStatus? status = null, CancellationToken cancellationToken = default)
    {
        var result = await sender.Send(new GetLeaveHistory(Actor, pageNumber, pageSize, status), cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<LeaveRequestDto>>.Ok(result.Items, meta: result.Meta));
    }

    [HttpGet("{id:long:min(1)}")]
    public async Task<IActionResult> Get(long id, CancellationToken ct)
        => Ok(ApiResponse<LeaveRequestDto>.Ok(await sender.Send(new GetLeaveRequest(Actor, id), ct)));

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] LeaveRequestInput input, CancellationToken ct)
    {
        var result = await sender.Send(new SaveLeaveRequest(Actor, null, input), ct);
        return CreatedAtAction(nameof(Get), new { id = result.Id }, ApiResponse<LeaveRequestDto>.Ok(result, "Leave request created."));
    }

    [HttpPut("{id:long:min(1)}")]
    public async Task<IActionResult> Update(long id, [FromBody] LeaveRequestInput input, CancellationToken ct)
        => Ok(ApiResponse<LeaveRequestDto>.Ok(await sender.Send(new SaveLeaveRequest(Actor, id, input), ct), "Draft updated."));

    [HttpDelete("{id:long:min(1)}")]
    public async Task<IActionResult> Cancel(long id, CancellationToken ct)
    {
        await sender.Send(new CancelLeaveRequest(Actor, id), ct);
        return NoContent();
    }

    [HttpGet("pending")]
    [Authorize(Policy = AuthorizationPolicies.RequireManager)]
    public async Task<IActionResult> Pending([FromQuery] int pageNumber = 1, [FromQuery] int pageSize = 10,
        [FromQuery] long? userId = null, [FromQuery] string? search = null, CancellationToken ct = default)
    {
        var result = await sender.Send(new GetPendingApprovals(Actor, pageNumber, pageSize, userId, search?.Trim()), ct);
        return Ok(ApiResponse<IReadOnlyList<LeaveRequestDto>>.Ok(result.Items, meta: result.Meta));
    }

    [HttpGet("team")]
    [Authorize(Policy = AuthorizationPolicies.RequireManager)]
    public async Task<IActionResult> Team([FromQuery] int? year, CancellationToken ct = default)
    {
        var result = await sender.Send(new GetTeamSummary(Actor, year), ct);
        return Ok(ApiResponse<IReadOnlyList<TeamMemberDto>>.Ok(result, meta: null));
    }

    [HttpPost("{id:long:min(1)}/approve")]
    [Authorize(Policy = AuthorizationPolicies.RequireManager)]
    public async Task<IActionResult> Approve(long id, CancellationToken ct)
        => Ok(ApiResponse<LeaveRequestDto>.Ok(await sender.Send(new ApproveLeaveRequest(Actor, id), ct),
            "Leave request approved."));

    [HttpPost("{id:long:min(1)}/reject")]
    [Authorize(Policy = AuthorizationPolicies.RequireManager)]
    public async Task<IActionResult> Reject(long id, [FromBody] RejectLeaveInput input, CancellationToken ct)
        => Ok(ApiResponse<LeaveRequestDto>.Ok(await sender.Send(new RejectLeaveRequest(Actor, id, input.Comment), ct),
            "Leave request rejected."));
}

[Route("api/v1/leave-balances")]
public sealed class LeaveBalancesController(ISender sender) : LeaveControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Own([FromQuery] int? year, CancellationToken ct)
        => Ok(ApiResponse<IReadOnlyList<LeaveBalanceDto>>.Ok(await sender.Send(new GetLeaveBalances(Actor, Year: year), ct)));

    [HttpGet("{userId:long:min(1)}")]
    [Authorize(Policy = AuthorizationPolicies.RequireManager)]
    public async Task<IActionResult> Employee(long userId, [FromQuery] int? year, CancellationToken ct)
        => Ok(ApiResponse<IReadOnlyList<LeaveBalanceDto>>.Ok(await sender.Send(new GetLeaveBalances(Actor, userId, year), ct)));

    [HttpPut]
    [Authorize(Policy = AuthorizationPolicies.RequireHRAdmin)]
    public async Task<IActionResult> Allocate([FromBody] LeaveBalanceInput input, CancellationToken ct)
        => Ok(ApiResponse<LeaveBalanceDto>.Ok(await sender.Send(new UpsertLeaveBalance(Actor, input), ct),
            "Leave balance saved."));
}

[Route("api/v1/holidays")]
public sealed class HolidaysController(ISender sender) : LeaveControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List([FromQuery] int? year, CancellationToken ct)
        => Ok(ApiResponse<IReadOnlyList<HolidayDto>>.Ok(await sender.Send(new GetHolidays(Actor, year), ct)));

    [HttpPost]
    [Authorize(Policy = AuthorizationPolicies.RequireHRAdmin)]
    public async Task<IActionResult> Create([FromBody] HolidayInput input, CancellationToken ct)
    {
        var result = await sender.Send(new CreateHoliday(Actor, input), ct);
        return CreatedAtAction(nameof(List), ApiResponse<HolidayDto>.Ok(result, "Holiday added."));
    }

    [HttpDelete("{id:long:min(1)}")]
    [Authorize(Policy = AuthorizationPolicies.RequireHRAdmin)]
    public async Task<IActionResult> Delete(long id, CancellationToken ct)
    {
        await sender.Send(new DeleteHoliday(Actor, id), ct);
        return NoContent();
    }
}

[Route("api/v1/leave-calendar")]
public sealed class LeaveCalendarController(LeaveCalendar calendar,
    Microsoft.Extensions.Options.IOptions<LeaveCalendarOptions> settings) : LeaveControllerBase
{
    [HttpGet]
    public IActionResult Get() => Ok(new
    {
        today = calendar.Today,
        yearStartMonth = settings.Value.YearStartMonth,
        configuredHolidays = settings.Value.Holidays
    });
}

[Route("api/v1/leave-types")]
public sealed class LeaveTypesController(ISender sender) : LeaveControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List([FromQuery] bool includeInactive = false, CancellationToken ct = default)
        => Ok(ApiResponse<IReadOnlyList<LeaveTypeDto>>.Ok(await sender.Send(new GetLeaveTypes(Actor, includeInactive), ct)));

    [HttpGet("{id:long:min(1)}")]
    public async Task<IActionResult> Get(long id, CancellationToken ct)
        => Ok(ApiResponse<LeaveTypeDto>.Ok(await sender.Send(new GetLeaveType(Actor, id), ct)));

    [HttpPost]
    [Authorize(Policy = AuthorizationPolicies.RequireHRAdmin)]
    public async Task<IActionResult> Create([FromBody] LeaveTypeInput input, CancellationToken ct)
        => Ok(ApiResponse<LeaveTypeDto>.Ok(await sender.Send(new UpsertLeaveType(Actor, null, input), ct),
            "Leave type created."));

    [HttpPut("{id:long:min(1)}")]
    [Authorize(Policy = AuthorizationPolicies.RequireHRAdmin)]
    public async Task<IActionResult> Update(long id, [FromBody] LeaveTypeInput input, CancellationToken ct)
        => Ok(ApiResponse<LeaveTypeDto>.Ok(await sender.Send(new UpsertLeaveType(Actor, id, input), ct),
            "Leave type updated."));

    [HttpDelete("{id:long:min(1)}")]
    [Authorize(Policy = AuthorizationPolicies.RequireHRAdmin)]
    public async Task<IActionResult> Delete(long id, CancellationToken ct)
    {
        await sender.Send(new DeleteLeaveType(Actor, id), ct);
        return NoContent();
    }
}
