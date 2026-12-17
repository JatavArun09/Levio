using System.Text.Json.Serialization;
using Levio.Modules.LeaveManagement.Domain.Enums;

namespace Levio.Modules.LeaveManagement.Application;

public sealed record LeaveActor(long UserId, bool IsManager, bool IsHRAdmin, long OrganizationId);

public sealed record LeaveRequestInput
{
    public long LeaveTypeId { get; init; }
    public DateOnly StartDate { get; init; }
    public DateOnly EndDate { get; init; }
    public bool IsHalfDay { get; init; }
    [JsonConverter(typeof(JsonStringEnumConverter<HalfDayType>))]
    public HalfDayType? HalfDayType { get; init; }
    public string Reason { get; init; } = string.Empty;
    public bool SaveAsDraft { get; init; }
}

public sealed record LeaveRequestDto(long Id, long UserId, long LeaveTypeId, string LeaveType,
    DateOnly StartDate, DateOnly EndDate, decimal NumberOfDays, bool IsHalfDay, string? HalfDayType,
    string Reason, string Status, DateTime AppliedAt, string? RejectionComment, string? EmployeeName = null,
    DateTime? ApprovedAt = null, long? ApprovedByUserId = null, int ApproverLevel = 1, string LeaveTypeCode = "");
public sealed record LeaveTypeDto(long Id, string Name, string Code, int DefaultDaysPerYear, bool IsActive,
    bool AllowHalfDay, bool CountCalendarDays, int MaxDaysPerRequest, int NoticeDays);
public sealed record LeaveBalanceDto(long LeaveTypeId, string LeaveType, string Code, int Year,
    decimal AllocatedDays, decimal UsedDays, decimal PendingDays, decimal AvailableDays);
public sealed record PageMeta(int PageNumber, int PageSize, int TotalCount)
{
    public int TotalPages => (int)Math.Ceiling((double)TotalCount / PageSize);
}
public sealed record Page<T>(IReadOnlyList<T> Items, PageMeta Meta);

public sealed record RejectLeaveInput(string Comment);

public sealed record LeaveBalanceInput
{
    public long UserId { get; init; }
    public long LeaveTypeId { get; init; }
    public int Year { get; init; }
    public decimal AllocatedDays { get; init; }
}

public sealed record HolidayInput
{
    public DateOnly Date { get; init; }
    public string Name { get; init; } = string.Empty;
}

public sealed record HolidayDto(long Id, DateOnly Date, string Name);

public sealed record TeamMemberBalanceDto(long LeaveTypeId, string LeaveType, string Code, decimal Allocated, decimal Used, decimal Remaining);
public sealed record TeamMemberDto(long Id, string EmployeeCode, string FullName, string DepartmentName, bool IsActive, IReadOnlyList<TeamMemberBalanceDto> Balances);

public sealed record LeaveTypeInput(string Name, string Code, int DefaultDaysPerYear, bool IsActive,
    bool? AllowHalfDay = null, bool? CountCalendarDays = null, int? MaxDaysPerRequest = null, int? NoticeDays = null);

public sealed record ApiResponse<T>(bool Success, string Message, T? Data, string[] Errors, PageMeta? Meta = null)
{
    public static ApiResponse<T> Ok(T data, string message = "Operation completed successfully.", PageMeta? meta = null)
        => new(true, message, data, [], meta);
}
