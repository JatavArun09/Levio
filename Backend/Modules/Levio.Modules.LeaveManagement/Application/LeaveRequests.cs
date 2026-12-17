using Levio.Modules.LeaveManagement.Domain.Enums;
using MediatR;

namespace Levio.Modules.LeaveManagement.Application;

public sealed record SaveLeaveRequest(LeaveActor Actor, long? Id, LeaveRequestInput Input) : IRequest<LeaveRequestDto>;
public sealed record CancelLeaveRequest(LeaveActor Actor, long Id) : IRequest<Unit>;
public sealed record ApproveLeaveRequest(LeaveActor Actor, long Id) : IRequest<LeaveRequestDto>;
public sealed record RejectLeaveRequest(LeaveActor Actor, long Id, string Comment) : IRequest<LeaveRequestDto>;
public sealed record GetLeaveRequest(LeaveActor Actor, long Id) : IRequest<LeaveRequestDto>;
public sealed record GetLeaveHistory(LeaveActor Actor, int PageNumber = 1, int PageSize = 10,
    LeaveStatus? Status = null) : IRequest<Page<LeaveRequestDto>>;
public sealed record GetPendingApprovals(LeaveActor Actor, int PageNumber = 1, int PageSize = 10,
    long? UserId = null, string? Search = null) : IRequest<Page<LeaveRequestDto>>;
public sealed record GetLeaveBalances(LeaveActor Actor, long? UserId = null, int? Year = null) : IRequest<IReadOnlyList<LeaveBalanceDto>>;
public sealed record GetLeaveTypes(LeaveActor Actor, bool IncludeInactive = false) : IRequest<IReadOnlyList<LeaveTypeDto>>;
public sealed record GetLeaveType(LeaveActor Actor, long Id) : IRequest<LeaveTypeDto>;
public sealed record UpsertLeaveType(LeaveActor Actor, long? Id, LeaveTypeInput Input) : IRequest<LeaveTypeDto>;
public sealed record DeleteLeaveType(LeaveActor Actor, long Id) : IRequest<Unit>;
public sealed record UpsertLeaveBalance(LeaveActor Actor, LeaveBalanceInput Input) : IRequest<LeaveBalanceDto>;
public sealed record GetHolidays(LeaveActor Actor, int? Year = null) : IRequest<IReadOnlyList<HolidayDto>>;
public sealed record CreateHoliday(LeaveActor Actor, HolidayInput Input) : IRequest<HolidayDto>;
public sealed record DeleteHoliday(LeaveActor Actor, long Id) : IRequest<Unit>;
public sealed record GetTeamSummary(LeaveActor Actor, int? Year = null) : IRequest<IReadOnlyList<TeamMemberDto>>;
