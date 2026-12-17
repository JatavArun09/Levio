using Levio.Modules.LeaveManagement.Domain.Enums;
using Microsoft.Extensions.Options;
using Levio.Modules.LeaveManagement.Domain.Entities;

namespace Levio.Modules.LeaveManagement.Application;

public sealed class LeaveCalendarOptions
{
    public int YearStartMonth { get; set; } = 4;
    public string TimeZoneId { get; set; } = "Asia/Kolkata";
    public DateOnly[] Holidays { get; set; } = [];
    public int MaxRequestDays { get; set; } = 30;
    public int MaxCasualLeaveDays { get; set; } = 5;
    public int EarnedLeaveNoticeDays { get; set; } = 7;
}

public sealed class LeaveCalendar(IOptions<LeaveCalendarOptions> settings, TimeProvider timeProvider)
{
    private readonly LeaveCalendarOptions options = settings.Value;
    public DateOnly Today => DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(timeProvider.GetUtcNow(),
        TimeZoneInfo.FindSystemTimeZoneById(options.TimeZoneId)).DateTime);
    public int Year(DateOnly date) => date.Month >= options.YearStartMonth ? date.Year : date.Year - 1;
    public DateOnly YearStart(int year) => new(year, options.YearStartMonth, 1);
    public LeaveTypeDto Policy(LeaveType type) => new(type.Id, type.Name, type.Code, type.DefaultDaysPerYear,
        type.IsActive, type.AllowHalfDay ?? type.Code is LeaveTypeCode.CL or LeaveTypeCode.SL,
        type.CountCalendarDays ?? type.Code == LeaveTypeCode.WFH,
        type.MaxDaysPerRequest ?? (type.Code == LeaveTypeCode.CL
            ? Math.Min(options.MaxRequestDays, options.MaxCasualLeaveDays) : options.MaxRequestDays),
        type.NoticeDays ?? (type.Code == LeaveTypeCode.EL ? options.EarnedLeaveNoticeDays : 0));

    public decimal Count(DateOnly start, DateOnly end, bool countCalendarDays, bool halfDay, IReadOnlySet<DateOnly> holidays)
    {
        decimal days = 0;
        for (var number = start.DayNumber; number <= end.DayNumber; number++)
        {
            var date = DateOnly.FromDayNumber(number);
            if (countCalendarDays || (date.DayOfWeek is not DayOfWeek.Saturday and not DayOfWeek.Sunday
                && !holidays.Contains(date))) days++;
        }
        return halfDay ? days / 2 : days;
    }
}
