using Levio.Modules.Auditing.Domain.Entities;
using Levio.Modules.Auditing.Domain.Repositories;
using Levio.Modules.Identity.Contracts;
using Levio.Modules.LeaveManagement.Domain.Entities;
using Levio.Modules.LeaveManagement.Domain.Enums;
using Levio.Modules.LeaveManagement.Domain.Exceptions;
using Levio.Modules.LeaveManagement.Domain.Repositories;
using Levio.SharedKernel.Domain;
using Levio.SharedKernel.Persistence;
using MediatR;
using Microsoft.Extensions.Options;

namespace Levio.Modules.LeaveManagement.Application;

internal sealed class LeaveHandlers(ILeaveRequestRepository requests, ILeaveBalanceRepository balances,
    ILeaveTypeRepository types, IHolidayRepository holidays, ILeaveWriteScope writes, IEmployeeDirectory employees,
    IUnitOfWork unitOfWork, LeaveCalendar calendar, IOptions<LeaveCalendarOptions> options, TimeProvider clock,
    IRepository<LeaveDelegate> delegates, IRepository<ApprovalRule> rules, IAuditLogRepository auditLogs) :
    IRequestHandler<SaveLeaveRequest, LeaveRequestDto>, IRequestHandler<CancelLeaveRequest, Unit>,
    IRequestHandler<ApproveLeaveRequest, LeaveRequestDto>, IRequestHandler<RejectLeaveRequest, LeaveRequestDto>,
    IRequestHandler<GetLeaveRequest, LeaveRequestDto>, IRequestHandler<GetLeaveHistory, Page<LeaveRequestDto>>,
    IRequestHandler<GetPendingApprovals, Page<LeaveRequestDto>>,
    IRequestHandler<GetLeaveBalances, IReadOnlyList<LeaveBalanceDto>>, IRequestHandler<GetLeaveTypes, IReadOnlyList<LeaveTypeDto>>,
    IRequestHandler<GetLeaveType, LeaveTypeDto>, IRequestHandler<UpsertLeaveBalance, LeaveBalanceDto>,
    IRequestHandler<GetHolidays, IReadOnlyList<HolidayDto>>, IRequestHandler<CreateHoliday, HolidayDto>,
    IRequestHandler<DeleteHoliday, Unit>, IRequestHandler<GetTeamSummary, IReadOnlyList<TeamMemberDto>>,
    IRequestHandler<UpsertLeaveType, LeaveTypeDto>, IRequestHandler<DeleteLeaveType, Unit>
{
    public async Task<LeaveRequestDto> Handle(SaveLeaveRequest command, CancellationToken ct)
    {
        await RequireActive(command.Actor, ct);
        var orgId = command.Actor.OrganizationId;
        return await writes.ExecuteAsync(command.Actor.UserId, async token =>
        {
            var input = command.Input;
            var existing = command.Id.HasValue ? await OwnedRequest(command.Id.Value, command.Actor.UserId, orgId) : null;
            if (existing is not null && existing.Status != LeaveStatus.Draft)
                throw new RequestConflictException("Only draft requests can be updated.");
            var type = await types.GetAsync(input.LeaveTypeId, orgId, token);
            if (type is null || !type.IsActive || type.IsDeleted) throw new BusinessRuleException("Select an active leave type.");
            if (input.StartDate < calendar.Today) throw new BusinessRuleException("Leave cannot start in the past.");
            var year = calendar.Year(input.StartDate);
            if (year is < 1900 or > 9998) throw new BusinessRuleException("Leave year is outside the supported range.");
            if (year != calendar.Year(input.EndDate))
                throw new BusinessRuleException("Split requests that cross the leave-year boundary into separate applications.");
            var policy = calendar.Policy(type);
            if (input.IsHalfDay && !policy.AllowHalfDay)
                throw new BusinessRuleException("This leave type only permits full days.");
            var holidayDates = new HashSet<DateOnly>(options.Value.Holidays);
            foreach (var holiday in await holidays.GetBetweenAsync(orgId, input.StartDate, input.EndDate, token))
                holidayDates.Add(holiday.Date);
            var days = calendar.Count(input.StartDate, input.EndDate, policy.CountCalendarDays, input.IsHalfDay, holidayDates);
            if (days <= 0) throw new BusinessRuleException("The selected dates contain no eligible leave days.");
            if (days > policy.MaxDaysPerRequest)
                throw new BusinessRuleException($"This leave type allows up to {policy.MaxDaysPerRequest} days per request.");
            var assignedApproverLevel = 1;
            if (!input.SaveAsDraft)
            {
                var applicableRule = await FindRuleAsync(type.Id, days, orgId);
                if (applicableRule is not null)
                {
                    assignedApproverLevel = applicableRule.ApproverRole == "HRAdmin" ? 2 : applicableRule.ApproverLevel;
                }
                if (input.StartDate.DayNumber - calendar.Today.DayNumber < policy.NoticeDays)
                    throw new BusinessRuleException($"This leave type requires {policy.NoticeDays} calendar days of notice.");
                if (await requests.HasOverlapAsync(command.Actor.UserId, orgId, input.StartDate, input.EndDate,
                    input.IsHalfDay, input.HalfDayType, command.Id, token))
                    throw new RequestConflictException("An active leave request already overlaps these dates.");
                var balance = await balances.GetAsync(command.Actor.UserId, orgId, type.Id, year, token);
                if (balance is null || balance.RemainingDays < days)
                    throw new LeaveBalanceException("Insufficient available leave balance. Ask HR to allocate your balance.");
                balance.RemainingDays -= days;
                balance.UpdatedAt = clock.GetUtcNow().UtcDateTime;
            }

            var request = existing ?? new LeaveRequest { UserId = command.Actor.UserId, OrganizationId = orgId, CreatedAt = clock.GetUtcNow().UtcDateTime };
            request.LeaveTypeId = type.Id;
            request.LeaveType = type;
            request.StartDate = input.StartDate;
            request.EndDate = input.EndDate;
            request.IsHalfDay = input.IsHalfDay;
            request.HalfDayType = input.HalfDayType;
            request.NumberOfDays = days;
            request.Reason = input.Reason.Trim();
            request.Status = input.SaveAsDraft ? LeaveStatus.Draft : LeaveStatus.Pending;
            request.ApproverLevel = assignedApproverLevel;
            request.UpdatedAt = clock.GetUtcNow().UtcDateTime;
            if (existing is null) await requests.AddAsync(request, token);
            await unitOfWork.SaveChangesAsync(token);
            return Map(request);
        }, ct);
    }

    public async Task<Unit> Handle(CancelLeaveRequest command, CancellationToken ct)
    {
        await RequireActive(command.Actor, ct);
        var orgId = command.Actor.OrganizationId;
        return await writes.ExecuteAsync(command.Actor.UserId, async token =>
        {
            var request = await OwnedRequest(command.Id, command.Actor.UserId, orgId);
            if (request.Status is not LeaveStatus.Draft and not LeaveStatus.Pending)
                throw new RequestConflictException("Only Pending or Draft requests can be cancelled.");
            if (request.Status == LeaveStatus.Pending)
            {
                var balance = await balances.GetAsync(request.UserId, orgId, request.LeaveTypeId, calendar.Year(request.StartDate), token)
                    ?? throw new RequestConflictException("The leave balance is missing; contact HR before cancellation.");
                balance.RemainingDays += request.NumberOfDays;
                balance.UpdatedAt = clock.GetUtcNow().UtcDateTime;
            }
            request.Status = LeaveStatus.Cancelled;
            request.UpdatedAt = clock.GetUtcNow().UtcDateTime;
            await unitOfWork.SaveChangesAsync(token);
            await auditLogs.AddAsync(new AuditLog
            {
                UserId = command.Actor.UserId,
                Action = "LeaveRequestCancelled",
                EntityName = "LeaveRequest",
                EntityId = request.Id.ToString(),
                NewValues = $"Status=Cancelled, Days={request.NumberOfDays}, CancelledBy={command.Actor.UserId}",
                IpAddress = string.Empty,
                CorrelationId = string.Empty,
                CreatedAt = clock.GetUtcNow().UtcDateTime,
                UpdatedAt = clock.GetUtcNow().UtcDateTime,
            });
            return Unit.Value;
        }, ct);
    }

    public async Task<LeaveRequestDto> Handle(ApproveLeaveRequest command, CancellationToken ct)
    {
        await RequireActive(command.Actor, ct);
        var orgId = command.Actor.OrganizationId;
        // Read only the lock key. Tracking the request here would reuse stale state after waiting for the lock.
        var ownerId = await requests.GetOwnerIdAsync(command.Id, orgId, ct)
            ?? throw new KeyNotFoundException("Leave request not found.");
        return await writes.ExecuteAsync(ownerId, async token =>
        {
            var request = await requests.GetByIdAsync(command.Id, orgId, token)
                ?? throw new KeyNotFoundException("Leave request not found.");
            if (request.IsDeleted || request.Status != LeaveStatus.Pending)
                throw new RequestConflictException("Only pending requests can be approved.");
            await RequireApprover(command.Actor, request.UserId, orgId, request.ApproverLevel, token);
            var balance = await balances.GetAsync(request.UserId, orgId, request.LeaveTypeId,
                calendar.Year(request.StartDate), token)
                ?? throw new RequestConflictException("The leave balance is missing; contact HR.");
            if (balance.AllocatedDays - balance.UsedDays < request.NumberOfDays)
                throw new BusinessRuleException("The allocation no longer covers this request. Ask HR to restore the balance.");
            var now = clock.GetUtcNow().UtcDateTime;
            balance.UsedDays += request.NumberOfDays;
            balance.UpdatedAt = now;
            request.Status = LeaveStatus.Approved;
            request.ApprovedAt = now;
            request.ApprovedByUserId = command.Actor.UserId;
            request.RejectionComment = null;
            request.UpdatedAt = now;
            await unitOfWork.SaveChangesAsync(token);
            await auditLogs.AddAsync(new AuditLog
            {
                UserId = command.Actor.UserId,
                Action = "LeaveRequestApproved",
                EntityName = "LeaveRequest",
                EntityId = request.Id.ToString(),
                NewValues = $"Status=Approved, Days={request.NumberOfDays}, ApprovedBy={command.Actor.UserId}",
                IpAddress = string.Empty,
                CorrelationId = string.Empty,
                CreatedAt = now,
                UpdatedAt = now,
            });
            return Map(request);
        }, ct);
    }

    public async Task<LeaveRequestDto> Handle(RejectLeaveRequest command, CancellationToken ct)
    {
        await RequireActive(command.Actor, ct);
        var orgId = command.Actor.OrganizationId;
        // Read only the lock key. Tracking the request here would reuse stale state after waiting for the lock.
        var ownerId = await requests.GetOwnerIdAsync(command.Id, orgId, ct)
            ?? throw new KeyNotFoundException("Leave request not found.");
        return await writes.ExecuteAsync(ownerId, async token =>
        {
            var request = await requests.GetByIdAsync(command.Id, orgId, token)
                ?? throw new KeyNotFoundException("Leave request not found.");
            if (request.IsDeleted || request.Status != LeaveStatus.Pending)
                throw new RequestConflictException("Only pending requests can be rejected.");
            await RequireApprover(command.Actor, request.UserId, orgId, request.ApproverLevel, token);
            var balance = await balances.GetAsync(request.UserId, orgId, request.LeaveTypeId,
                calendar.Year(request.StartDate), token)
                ?? throw new RequestConflictException("The leave balance is missing; contact HR before rejection.");
            var now = clock.GetUtcNow().UtcDateTime;
            balance.RemainingDays += request.NumberOfDays;
            balance.UpdatedAt = now;
            request.Status = LeaveStatus.Rejected;
            request.RejectionComment = command.Comment.Trim();
            request.UpdatedAt = now;
            await unitOfWork.SaveChangesAsync(token);
            await auditLogs.AddAsync(new AuditLog
            {
                UserId = command.Actor.UserId,
                Action = "LeaveRequestRejected",
                EntityName = "LeaveRequest",
                EntityId = request.Id.ToString(),
                NewValues = $"Status=Rejected, Days={request.NumberOfDays}, RejectedBy={command.Actor.UserId}, Comment={command.Comment.Trim()}",
                IpAddress = string.Empty,
                CorrelationId = string.Empty,
                CreatedAt = now,
                UpdatedAt = now,
            });
            return Map(request);
        }, ct);
    }

    public async Task<Page<LeaveRequestDto>> Handle(GetPendingApprovals query, CancellationToken ct)
    {
        await RequireActive(query.Actor, ct);
        if (!query.Actor.IsManager && !query.Actor.IsHRAdmin)
            throw new ResourceForbiddenException("Only managers or HR can view pending approvals.");
        var page = await requests.GetPageForApproverAsync(query.Actor.UserId, query.Actor.IsHRAdmin,
            query.UserId, query.Search, query.Actor.OrganizationId, calendar.Today, query.PageNumber, query.PageSize, ct);
        return new Page<LeaveRequestDto>(page.Items.Select(i => Map(i.Request, i.EmployeeName)).ToList(),
            new PageMeta(query.PageNumber, query.PageSize, page.TotalCount));
    }

    public async Task<LeaveBalanceDto> Handle(UpsertLeaveBalance command, CancellationToken ct)
    {
        await RequireActive(command.Actor, ct);
        if (!command.Actor.IsHRAdmin)
            throw new ResourceForbiddenException("Only HR can allocate leave balances.");
        var input = command.Input;
        var orgId = command.Actor.OrganizationId;
        var employee = await employees.GetAsync(input.UserId, ct) ?? throw new KeyNotFoundException("Employee not found.");
        if (employee.OrganizationId != orgId)
            throw new ResourceForbiddenException("You can only allocate balances for employees in your organization.");
        if (!employee.IsActive)
            throw new BusinessRuleException("Balances can only be allocated to active employees.");
        var type = await types.GetAsync(input.LeaveTypeId, orgId, ct);
        if (type is null || !type.IsActive || type.IsDeleted)
            throw new BusinessRuleException("Select an active leave type.");
        return await writes.ExecuteAsync(input.UserId, async token =>
        {
            var pending = (await requests.GetPendingDaysAsync(input.UserId, orgId, calendar.YearStart(input.Year),
                calendar.YearStart(input.Year + 1), token)).GetValueOrDefault(type.Id);
            var balance = await balances.GetAsync(input.UserId, orgId, type.Id, input.Year, token);
            var used = balance?.UsedDays ?? 0;
            var remaining = input.AllocatedDays - used - pending;
            if (remaining < 0)
                throw new BusinessRuleException("Allocation is below the days already used or reserved for this leave year.");
            var now = clock.GetUtcNow().UtcDateTime;
            if (balance is null)
            {
                balance = new LeaveBalance { UserId = input.UserId, OrganizationId = orgId, LeaveTypeId = type.Id, Year = input.Year, CreatedAt = now };
                await balances.AddAsync(balance, token);
            }
            balance.AllocatedDays = input.AllocatedDays;
            balance.UsedDays = used;
            balance.RemainingDays = remaining;
            balance.UpdatedAt = now;
            await unitOfWork.SaveChangesAsync(token);
            return new LeaveBalanceDto(type.Id, type.Name, type.Code, input.Year,
                balance.AllocatedDays, balance.UsedDays, pending, balance.RemainingDays);
        }, ct);
    }

    public async Task<IReadOnlyList<HolidayDto>> Handle(GetHolidays query, CancellationToken ct)
    {
        await RequireActive(query.Actor, ct);
        var year = query.Year ?? calendar.Year(calendar.Today);
        var list = await holidays.GetForYearAsync(query.Actor.OrganizationId, calendar.YearStart(year), calendar.YearStart(year + 1), ct);
        return list.Select(h => new HolidayDto(h.Id, h.Date, h.Name)).ToList();
    }

    public async Task<IReadOnlyList<TeamMemberDto>> Handle(GetTeamSummary query, CancellationToken ct)
    {
        await RequireActive(query.Actor, ct);
        if (!query.Actor.IsManager && !query.Actor.IsHRAdmin)
            throw new ResourceForbiddenException("Only managers can view the team summary.");
        var orgId = query.Actor.OrganizationId;
        var year = query.Year ?? calendar.Year(calendar.Today);
        var directory = await employees.GetDirectoryAsync(orgId, ct);
        if (!query.Actor.IsHRAdmin)
        {
            var today = calendar.Today;
            var activeDelegations = await delegates.FindAsync(d =>
                !d.IsDeleted && d.IsActive && d.OrganizationId == orgId &&
                d.DelegateUserId == query.Actor.UserId && d.StartDate <= today && today <= d.EndDate);
            var delegatedManagerIds = activeDelegations.Select(d => d.UserId).ToHashSet();
            directory = directory.Where(e =>
                e.DepartmentManagerId == query.Actor.UserId ||
                (e.DepartmentManagerId.HasValue && delegatedManagerIds.Contains(e.DepartmentManagerId.Value)) ||
                e.Id == query.Actor.UserId).ToList();
        }
        var allTypes = await types.GetActiveAsync(orgId, ct);
        var allocations = (await balances.GetTeamForYearAsync(directory.Select(e => e.Id).ToArray(), orgId, year, ct))
            .ToDictionary(b => (b.UserId, b.LeaveTypeId));
        var result = new List<TeamMemberDto>(directory.Count);
        foreach (var e in directory)
        {
            var balancesDto = allTypes.Select(type =>
            {
                var b = allocations.GetValueOrDefault((e.Id, type.Id));
                return new TeamMemberBalanceDto(type.Id, type.Name, type.Code,
                    b?.AllocatedDays ?? 0, b?.UsedDays ?? 0, b?.RemainingDays ?? 0);
            }).ToList();
            result.Add(new TeamMemberDto(e.Id, e.EmployeeCode, e.FullName, e.DepartmentName, e.IsActive, balancesDto));
        }
        return result;
    }

    public async Task<HolidayDto> Handle(CreateHoliday command, CancellationToken ct)
    {
        await RequireActive(command.Actor, ct);
        if (!command.Actor.IsHRAdmin)
            throw new ResourceForbiddenException("Only HR can manage holidays.");
        var input = command.Input;
        var orgId = command.Actor.OrganizationId;
        if (await holidays.GetByDateAsync(orgId, input.Date, ct) is not null)
            throw new RequestConflictException("A holiday already exists on that date.");
        var now = clock.GetUtcNow().UtcDateTime;
        var holiday = new Holiday { Date = input.Date, Name = input.Name.Trim(), OrganizationId = orgId, CreatedAt = now, UpdatedAt = now };
        await holidays.AddAsync(holiday, ct);
        await unitOfWork.SaveChangesAsync(ct);
        return new HolidayDto(holiday.Id, holiday.Date, holiday.Name);
    }

    public async Task<Unit> Handle(DeleteHoliday command, CancellationToken ct)
    {
        await RequireActive(command.Actor, ct);
        if (!command.Actor.IsHRAdmin)
            throw new ResourceForbiddenException("Only HR can manage holidays.");
        var orgId = command.Actor.OrganizationId;
        var holiday = await holidays.GetByIdAsync(command.Id, orgId, ct) ?? throw new KeyNotFoundException("Holiday not found.");
        holidays.Remove(holiday);
        await unitOfWork.SaveChangesAsync(ct);
        return Unit.Value;
    }

    public async Task<LeaveRequestDto> Handle(GetLeaveRequest query, CancellationToken ct)
    {
        await RequireActive(query.Actor, ct);
        var orgId = query.Actor.OrganizationId;
        var request = await requests.GetByIdAsync(query.Id, orgId);
        if (request is null || request.IsDeleted) throw new KeyNotFoundException("Leave request not found.");
        await RequireAccess(query.Actor, request.UserId, orgId, ct);
        var employee = await employees.GetAsync(request.UserId, ct);
        return Map(request, employee?.FullName);
    }

    public async Task<Page<LeaveRequestDto>> Handle(GetLeaveHistory query, CancellationToken ct)
    {
        await RequireActive(query.Actor, ct);
        var page = await requests.GetPageAsync(query.Actor.UserId, query.Actor.OrganizationId, query.PageNumber, query.PageSize, query.Status, ct);
        return new Page<LeaveRequestDto>(page.Items.Select(r => Map(r)).ToList(), new PageMeta(query.PageNumber, query.PageSize, page.TotalCount));
    }

    public async Task<IReadOnlyList<LeaveBalanceDto>> Handle(GetLeaveBalances query, CancellationToken ct)
    {
        await RequireActive(query.Actor, ct);
        var orgId = query.Actor.OrganizationId;
        var userId = query.UserId ?? query.Actor.UserId;
        await RequireAccess(query.Actor, userId, orgId, ct);
        var year = query.Year ?? calendar.Year(calendar.Today);
        var allTypes = await types.GetActiveAsync(orgId, ct);
        var allocations = await balances.GetForYearAsync(userId, orgId, year, ct);
        var pending = await requests.GetPendingDaysAsync(userId, orgId, calendar.YearStart(year), calendar.YearStart(year + 1), ct);
        return allTypes.Select(type =>
        {
            var allocation = allocations.SingleOrDefault(b => b.LeaveTypeId == type.Id);
            return new LeaveBalanceDto(type.Id, type.Name, type.Code, year,
                allocation?.AllocatedDays ?? 0, allocation?.UsedDays ?? 0,
                pending.GetValueOrDefault(type.Id), allocation?.RemainingDays ?? 0);
        }).ToList();
    }

    public async Task<IReadOnlyList<LeaveTypeDto>> Handle(GetLeaveTypes query, CancellationToken ct)
    {
        await RequireActive(query.Actor, ct);
        var list = query.IncludeInactive && query.Actor.IsHRAdmin
            ? await types.GetAllAsync(query.Actor.OrganizationId, ct)
            : await types.GetActiveAsync(query.Actor.OrganizationId, ct);
        return list.Select(calendar.Policy).ToList();
    }

    public async Task<LeaveTypeDto> Handle(GetLeaveType query, CancellationToken ct)
    {
        await RequireActive(query.Actor, ct);
        var type = await types.GetAsync(query.Id, query.Actor.OrganizationId, ct);
        return type is { IsActive: true, IsDeleted: false } ? calendar.Policy(type) : throw new KeyNotFoundException("Leave type not found.");
    }

    public async Task<LeaveTypeDto> Handle(UpsertLeaveType command, CancellationToken ct)
    {
        await RequireActive(command.Actor, ct);
        if (!command.Actor.IsHRAdmin)
            throw new ResourceForbiddenException("Only HR can manage leave types.");
        var orgId = command.Actor.OrganizationId;
        var input = command.Input;
        var now = clock.GetUtcNow().UtcDateTime;
        LeaveType type;
        var existingTypes = await types.GetAllAsync(orgId, ct);
        var trimmedName = input.Name.Trim();
        var code = input.Code.ToUpperInvariant();
        if (command.Id.HasValue)
        {
            type = await types.GetAsync(command.Id.Value, orgId, ct)
                ?? throw new KeyNotFoundException("Leave type not found.");
            if (existingTypes.Any(t => t.Id != command.Id.Value && t.Code == code))
                throw new RequestConflictException("A leave type with this code already exists.");
            type.Name = trimmedName;
            if (type.Code != code)
                throw new BusinessRuleException("Leave codes are fixed to preserve history. Create a new leave type instead.");
            type.DefaultDaysPerYear = input.DefaultDaysPerYear;
            type.IsActive = input.IsActive;
            type.UpdatedAt = now;
        }
        else
        {
            if (existingTypes.Any(t => t.Code == code))
                throw new RequestConflictException("A leave type with this code already exists.");
            type = new LeaveType {
                Name = trimmedName,
                Code = code,
                DefaultDaysPerYear = input.DefaultDaysPerYear,
                OrganizationId = orgId,
                IsActive = input.IsActive,
                CreatedAt = now,
                UpdatedAt = now,
            };
            await types.AddAsync(type, ct);
        }
        type.AllowHalfDay = input.AllowHalfDay ?? type.AllowHalfDay;
        type.CountCalendarDays = input.CountCalendarDays ?? type.CountCalendarDays;
        type.MaxDaysPerRequest = input.MaxDaysPerRequest ?? type.MaxDaysPerRequest;
        type.NoticeDays = input.NoticeDays ?? type.NoticeDays;
        await unitOfWork.SaveChangesAsync(ct);
        return calendar.Policy(type);
    }

    public async Task<Unit> Handle(DeleteLeaveType command, CancellationToken ct)
    {
        await RequireActive(command.Actor, ct);
        if (!command.Actor.IsHRAdmin)
            throw new ResourceForbiddenException("Only HR can manage leave types.");
        var type = await types.GetAsync(command.Id, command.Actor.OrganizationId, ct)
            ?? throw new KeyNotFoundException("Leave type not found.");
        type.IsDeleted = true;
        type.IsActive = false;
        type.UpdatedAt = clock.GetUtcNow().UtcDateTime;
        await unitOfWork.SaveChangesAsync(ct);
        return Unit.Value;
    }

    private async Task RequireActive(LeaveActor actor, CancellationToken ct)
    {
        if (actor.UserId <= 0 || actor.OrganizationId <= 0 ||
            await employees.GetAsync(actor.UserId, ct) is not { IsActive: true } employee || employee.OrganizationId != actor.OrganizationId)
            throw new ResourceForbiddenException("An active employee account is required.");
    }

    private async Task RequireAccess(LeaveActor actor, long userId, long orgId, CancellationToken ct)
    {
        if (actor.UserId == userId) return;
        var employee = await employees.GetAsync(userId, ct) ?? throw new KeyNotFoundException("Employee not found.");
        if (employee.OrganizationId != orgId)
            throw new ResourceForbiddenException("You cannot access this employee's leave data.");
        if (actor.IsHRAdmin || (actor.IsManager && employee.DepartmentManagerId == actor.UserId))
            return;
        if (actor.IsManager && employee.DepartmentManagerId is { } managerId)
        {
            var today = calendar.Today;
            var isDelegate = await delegates.FindAsync(d =>
                !d.IsDeleted && d.IsActive && d.OrganizationId == orgId &&
                d.UserId == managerId && d.DelegateUserId == actor.UserId &&
                d.StartDate <= today && today <= d.EndDate);
            if (isDelegate.Count > 0) return;
        }
        throw new ResourceForbiddenException("You cannot access this employee's leave data.");
    }

    private async Task RequireApprover(LeaveActor actor, long userId, long orgId, int approverLevel, CancellationToken ct)
    {
        if (actor.UserId == userId)
            throw new ResourceForbiddenException("You cannot approve or reject your own leave request.");
        var employee = await employees.GetAsync(userId, ct) ?? throw new KeyNotFoundException("Employee not found.");
        if (employee.OrganizationId != orgId)
            throw new ResourceForbiddenException("You cannot approve requests for employees outside your organization.");
        if (actor.IsHRAdmin) return;
        if (approverLevel >= 2)
            throw new ResourceForbiddenException("This leave request requires HR Admin approval.");
        if (employee.DepartmentManagerId == actor.UserId) return;
        var today = calendar.Today;
        var isDelegate = await delegates.FindAsync(d =>
            !d.IsDeleted && d.OrganizationId == orgId &&
            d.UserId == employee.DepartmentManagerId &&
            d.DelegateUserId == actor.UserId &&
            d.IsActive &&
            d.StartDate <= today &&
            today <= d.EndDate);
        if (isDelegate.Count == 0)
            throw new ResourceForbiddenException("Only the employee's manager, their delegate, or HR can decide this request.");
    }

    private async Task<LeaveRequest> OwnedRequest(long id, long userId, long orgId)
    {
        var request = await requests.GetByIdAsync(id, orgId);
        return request is { IsDeleted: false } && request.UserId == userId ? request
            : throw new KeyNotFoundException("Leave request not found.");
    }

    private static LeaveRequestDto Map(LeaveRequest request, string? employeeName = null) => new(request.Id, request.UserId, request.LeaveTypeId,
        request.LeaveType.Name, request.StartDate, request.EndDate, request.NumberOfDays, request.IsHalfDay,
        request.HalfDayType?.ToString(), request.Reason, request.Status.ToString(), request.CreatedAt, request.RejectionComment,
        employeeName, request.ApprovedAt, request.ApprovedByUserId, request.ApproverLevel, request.LeaveType.Code);

    private async Task<ApprovalRule?> FindRuleAsync(long leaveTypeId, decimal days, long orgId)
    {
        var all = await rules.FindAsync(r => !r.IsDeleted && r.IsActive && r.OrganizationId == orgId && r.LeaveTypeId == leaveTypeId && r.MinDays <= days && r.MaxDays >= days);
        return all.OrderByDescending(r => r.ApproverLevel).ThenByDescending(r => r.MinDays).FirstOrDefault();
    }
}
