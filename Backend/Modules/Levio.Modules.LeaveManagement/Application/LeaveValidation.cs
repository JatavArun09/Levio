using FluentValidation;
using MediatR;
using Microsoft.Extensions.Logging;

namespace Levio.Modules.LeaveManagement.Application;

internal sealed class LeaveRequestInputValidator : AbstractValidator<LeaveRequestInput>
{
    public LeaveRequestInputValidator()
    {
        RuleFor(x => x.LeaveTypeId).GreaterThan(0);
        RuleFor(x => x.StartDate).NotEqual(default(DateOnly));
        RuleFor(x => x.EndDate).NotEqual(default(DateOnly)).GreaterThanOrEqualTo(x => x.StartDate);
        RuleFor(x => x).Must(x => x.EndDate.DayNumber - x.StartDate.DayNumber <= 366)
            .WithMessage("A request cannot span more than one year.");
        RuleFor(x => x.Reason).NotEmpty().Must(x => x is not null && x.Trim().Length is >= 10 and <= 500)
            .WithMessage("Reason must contain 10 to 500 characters.")
            .Must(x => x is null || (!x.Contains('<') && !x.Contains('>'))).WithMessage("Reason must be plain text.");
        RuleFor(x => x.HalfDayType).NotNull().When(x => x.IsHalfDay);
        RuleFor(x => x.HalfDayType).IsInEnum().When(x => x.HalfDayType.HasValue);
        RuleFor(x => x.HalfDayType).Null().When(x => !x.IsHalfDay);
        RuleFor(x => x.EndDate).Equal(x => x.StartDate).When(x => x.IsHalfDay)
            .WithMessage("Half-day leave must start and end on the same day.");
    }
}

internal sealed class SaveLeaveRequestValidator : AbstractValidator<SaveLeaveRequest>
{
    public SaveLeaveRequestValidator()
    {
        RuleFor(x => x.Input).NotNull().SetValidator(new LeaveRequestInputValidator());
        RuleFor(x => x.Id).GreaterThan(0).When(x => x.Id.HasValue);
    }
}

internal sealed class GetLeaveHistoryValidator : AbstractValidator<GetLeaveHistory>
{
    public GetLeaveHistoryValidator()
    {
        RuleFor(x => x.PageNumber).InclusiveBetween(1, 1_000_000);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
        RuleFor(x => x.Status).IsInEnum().When(x => x.Status.HasValue);
    }
}

internal sealed class GetLeaveBalancesValidator : AbstractValidator<GetLeaveBalances>
{
    public GetLeaveBalancesValidator()
    {
        RuleFor(x => x.Year).InclusiveBetween(1900, 9998).When(x => x.Year.HasValue);
        RuleFor(x => x.UserId).GreaterThan(0).When(x => x.UserId.HasValue);
    }
}

internal sealed class ApproveLeaveRequestValidator : AbstractValidator<ApproveLeaveRequest>
{
    public ApproveLeaveRequestValidator()
    {
        RuleFor(x => x.Id).GreaterThan(0);
    }
}

internal sealed class RejectLeaveRequestValidator : AbstractValidator<RejectLeaveRequest>
{
    public RejectLeaveRequestValidator()
    {
        RuleFor(x => x.Id).GreaterThan(0);
        RuleFor(x => x.Comment).Must(x => x is not null && x.Trim().Length is >= 10 and <= 500)
            .WithMessage("Comment must contain 10 to 500 characters.")
            .Must(x => x is null || (!x.Contains('<') && !x.Contains('>'))).WithMessage("Comment must be plain text.");
    }
}

internal sealed class GetPendingApprovalsValidator : AbstractValidator<GetPendingApprovals>
{
    public GetPendingApprovalsValidator()
    {
        RuleFor(x => x.Search).MaximumLength(100);
        RuleFor(x => x.PageNumber).InclusiveBetween(1, 1_000_000);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
        RuleFor(x => x.UserId).GreaterThan(0).When(x => x.UserId.HasValue);
    }
}

internal sealed class UpsertLeaveBalanceValidator : AbstractValidator<UpsertLeaveBalance>
{
    public UpsertLeaveBalanceValidator()
    {
        RuleFor(x => x.Input).NotNull();
        When(x => x.Input is not null, () =>
        {
            RuleFor(x => x.Input.UserId).GreaterThan(0);
            RuleFor(x => x.Input.LeaveTypeId).GreaterThan(0);
            RuleFor(x => x.Input.Year).InclusiveBetween(1900, 9998);
            RuleFor(x => x.Input.AllocatedDays).InclusiveBetween(0, 366).PrecisionScale(5, 2, true);
        });
    }
}

internal sealed class CreateHolidayValidator : AbstractValidator<CreateHoliday>
{
    public CreateHolidayValidator()
    {
        RuleFor(x => x.Input).NotNull();
        When(x => x.Input is not null, () =>
        {
            RuleFor(x => x.Input.Date).NotEqual(default(DateOnly));
            RuleFor(x => x.Input.Name).Must(x => x is not null && x.Trim().Length is >= 2 and <= 100)
                .WithMessage("Holiday name must contain 2 to 100 characters.")
                .Must(x => x is null || (!x.Contains('<') && !x.Contains('>'))).WithMessage("Holiday name must be plain text.");
        });
    }
}

internal sealed class GetHolidaysValidator : AbstractValidator<GetHolidays>
{
    public GetHolidaysValidator()
    {
        RuleFor(x => x.Year).InclusiveBetween(1900, 9998).When(x => x.Year.HasValue);
    }
}

internal sealed class UpsertLeaveTypeValidator : AbstractValidator<UpsertLeaveType>
{
    public UpsertLeaveTypeValidator()
    {
        RuleFor(x => x.Id).GreaterThan(0).When(x => x.Id.HasValue);
        RuleFor(x => x.Input).NotNull();
        When(x => x.Input is not null, () =>
        {
            RuleFor(x => x.Input.Name).Must(x => x is not null && x.Trim().Length is >= 2 and <= 100)
                .WithMessage("Leave type name must contain 2 to 100 characters.")
                .Must(x => x is null || (!x.Contains('<') && !x.Contains('>'))).WithMessage("Leave type name must be plain text.");
            RuleFor(x => x.Input.Code).NotEmpty().Matches("^[a-zA-Z][a-zA-Z0-9_-]{0,15}\\z")
                .WithMessage("Use a code of up to 16 letters, numbers, underscores or hyphens, starting with a letter.");
            RuleFor(x => x.Input.MaxDaysPerRequest).InclusiveBetween(1, 366);
            RuleFor(x => x.Input.NoticeDays).InclusiveBetween(0, 365);
            RuleFor(x => x.Input.DefaultDaysPerYear).InclusiveBetween(0, 366);
        });
    }
}

internal sealed class LeaveValidationBehavior<TRequest, TResponse>(IEnumerable<IValidator<TRequest>> validators,
    ILogger<LeaveValidationBehavior<TRequest, TResponse>> logger) : IPipelineBehavior<TRequest, TResponse> where TRequest : notnull
{
    public async Task<TResponse> Handle(TRequest request, RequestHandlerDelegate<TResponse> next, CancellationToken cancellationToken)
    {
        foreach (var validator in validators) await validator.ValidateAndThrowAsync(request, cancellationToken);
        logger.LogDebug("Handling {RequestType}", typeof(TRequest).Name);
        return await next();
    }
}
