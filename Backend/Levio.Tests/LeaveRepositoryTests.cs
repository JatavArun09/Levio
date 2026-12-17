using Levio.Infrastructure;
using Levio.Modules.Identity;
using Levio.Modules.Identity.Domain.Repositories;
using Levio.Modules.Identity.Presentation.Controllers;
using Levio.Modules.Identity.Application.DTOs.Auth;
using Levio.Modules.LeaveManagement;
using Levio.Modules.LeaveManagement.Application;
using Levio.SharedKernel.Domain;
using MediatR;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;
using Levio.Modules.Identity.Domain.Entities;
using Levio.Infrastructure.Data;
using Levio.Modules.LeaveManagement.Domain.Entities;
using Levio.Modules.LeaveManagement.Domain.Enums;
using Levio.Modules.LeaveManagement.Domain.Repositories;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Levio.Tests;

public sealed class LeaveRepositoryTests : IAsyncLifetime
{
    // Use the real mappings with independent fixtures. Production migrations populate
    // manager references after user insertion to avoid a circular seed dependency.
    private sealed class TestContext(DbContextOptions<ApplicationDbContext> options) : ApplicationDbContext(options)
    {
        protected override void OnModelCreating(ModelBuilder builder) =>
            builder.ApplyConfigurationsFromAssembly(typeof(ApplicationDbContext).Assembly,
                type => type.Namespace?.EndsWith(".Configurations") == true);
    }

    private sealed class TestClock : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => new(2026, 12, 1, 6, 0, 0, TimeSpan.Zero);
    }

    // SQLite has no sp_getapplock. These workflow tests run sequentially on one connection.
    private sealed class TestWrites : ILeaveWriteScope
    {
        public Task<T> ExecuteAsync<T>(long userId, Func<CancellationToken, Task<T>> operation, CancellationToken ct)
            => operation(ct);
    }

    private readonly ServiceProvider services = new ServiceCollection()
        .AddLogging()
        .AddIdentityModule(new ConfigurationBuilder().Build())
        .AddLeaveManagementModule(new ConfigurationBuilder().Build())
        .AddInfrastructure(new ConfigurationBuilder().Build())
        .AddSingleton<TimeProvider>(new TestClock())
        .AddSingleton<ILeaveWriteScope>(new TestWrites())
        .AddScoped<ApplicationDbContext>(_ => new TestContext(new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseSqlite("Data Source=:memory:").Options))
        .BuildServiceProvider();

    private ApplicationDbContext Db => services.GetRequiredService<ApplicationDbContext>();
    private ILeaveRequestRepository Requests => services.GetRequiredService<ILeaveRequestRepository>();

    public async Task InitializeAsync()
    {
        await Db.Database.OpenConnectionAsync();
        await Db.Database.EnsureCreatedAsync();
        Db.Organizations.Add(new Organization { Id = 1, Name = "Acme", Code = "AC" });
        Db.Departments.Add(new Department { Id = 1, OrganizationId = 1, Name = "Finance" });
        Db.LeaveTypes.Add(new LeaveType { Id = 1, OrganizationId = 1, Name = "Casual", Code = LeaveTypeCode.CL });
        foreach (var id in new long[] { 6, 7, 8 })
        {
            Db.Users.Add(new User
            {
                Id = id, OrganizationId = 1, DepartmentId = 1, FirstName = $"Employee{id}",
                Email = $"test{id}@example.test", EmployeeCode = $"E{id}"
            });
            Db.LeaveBalances.Add(new LeaveBalance { OrganizationId = 1, UserId = id, LeaveTypeId = 1, Year = 2026 });
        }
        Db.LeaveRequests.Add(new LeaveRequest
        {
            Id = 6, UserId = 6, LeaveTypeId = 1, OrganizationId = 1, Status = LeaveStatus.Pending
        });
        await Db.SaveChangesAsync();
        Db.ChangeTracker.Clear();
    }

    public Task DisposeAsync() => services.DisposeAsync().AsTask();

    [Fact]
    public async Task CustomPolicyEnforcesNoticeAndDurationAndSettlesReservedDaysOnce()
    {
        var sender = services.GetRequiredService<ISender>();
        var hr = new LeaveActor(6, false, true, 1);
        var employee = new LeaveActor(7, false, false, 1);
        var input = new LeaveTypeInput("Family leave", "family", 12, true, false, true, 3, 2);
        var type = await sender.Send(new UpsertLeaveType(hr, null, input));
        Assert.Equal("FAMILY", type.Code);
        Assert.True(type.CountCalendarDays);
        await sender.Send(new UpsertLeaveBalance(hr, new LeaveBalanceInput
        {
            UserId = 7, Year = 2026, LeaveTypeId = type.Id, AllocatedDays = 12
        }));

        var start = new DateOnly(2026, 12, 4);
        var request = new LeaveRequestInput
        {
            LeaveTypeId = type.Id, StartDate = start, EndDate = start.AddDays(2), Reason = "Family gathering"
        };
        Task<LeaveRequestDto> Submit(LeaveRequestInput data) => sender.Send(new SaveLeaveRequest(employee, null, data));
        await Assert.ThrowsAnyAsync<DomainException>(() => Submit(request with { EndDate = start.AddDays(3) }));
        await Assert.ThrowsAnyAsync<DomainException>(() => Submit(request with { StartDate = start.AddDays(-2), EndDate = start }));
        await Assert.ThrowsAnyAsync<DomainException>(() => Submit(request with { EndDate = start, IsHalfDay = true, HalfDayType = HalfDayType.AM }));
        var draft = await Submit(request with { SaveAsDraft = true });
        Assert.Equal(12m, (await Db.LeaveBalances.SingleAsync(b => b.LeaveTypeId == type.Id)).RemainingDays);
        var pending = await sender.Send(new SaveLeaveRequest(employee, draft.Id, request));
        Assert.Equal(3m, pending.NumberOfDays);
        Db.ChangeTracker.Clear();
        Assert.Equal(9m, (await Db.LeaveBalances.SingleAsync(b => b.LeaveTypeId == type.Id)).RemainingDays);
        await Assert.ThrowsAnyAsync<DomainException>(() => Submit(request));
        await sender.Send(new ApproveLeaveRequest(hr, pending.Id));
        Db.ChangeTracker.Clear();
        await Assert.ThrowsAsync<RequestConflictException>(() => sender.Send(new ApproveLeaveRequest(hr, pending.Id)));
        var balance = await Db.LeaveBalances.SingleAsync(b => b.LeaveTypeId == type.Id);
        Assert.Equal(3m, balance.UsedDays);
        Assert.Equal(9m, balance.RemainingDays);
    }

    [Fact]
    public async Task OnboardingCreatesPrimaryMembershipAndDeactivationRevokesRenewal()
    {
        Db.Roles.Add(new Role { Id = 1, Name = "Employee" });
        await Db.SaveChangesAsync();
        var controller = ActivatorUtilities.CreateInstance<EmployeesController>(services);
        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext
            {
                User = new ClaimsPrincipal(new ClaimsIdentity([new Claim("organizationId", "1")]))
            }
        };
        var input = new EmployeeCreateRequest("Test", "User", "staff@example.test", "STAFF", 1,
            "Employee", Guid.NewGuid().ToString("N") + "Ab2!", null);
        var created = Assert.IsType<ObjectResult>(await controller.Create(input, default));
        Assert.Equal(201, created.StatusCode);
        Db.ChangeTracker.Clear();
        var user = await Db.Users.Include(u => u.OrganizationUsers).Include(u => u.UserRoles)
            .SingleAsync(u => u.Email == input.Email);
        var membership = Assert.Single(user.OrganizationUsers);
        Assert.True(membership.IsPrimary);
        Assert.Equal(user.OrganizationId, membership.OrganizationId);
        Assert.Equal(1L, Assert.Single(user.UserRoles).RoleId);
        Db.RefreshTokens.Add(new RefreshToken { UserId = user.Id, TokenHash = "example", ExpiresAt = DateTime.UtcNow.AddDays(1) });
        await Db.SaveChangesAsync();
        var users = services.GetRequiredService<IUserRepository>();
        Assert.False(await users.SetActiveAsync(user.Id, 2, false));
        Assert.True(await users.SetActiveAsync(user.Id, 1, false));
        Assert.True(await users.SetActiveAsync(user.Id, 1, true));
        Db.ChangeTracker.Clear();
        Assert.True((await Db.RefreshTokens.SingleAsync()).IsRevoked);
    }

    [Fact]
    public async Task ProfileRejectsInvalidPhoneAndPersistsContactFields()
    {
        var users = services.GetRequiredService<IUserRepository>();
        var context = new DefaultHttpContext
        {
            User = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, "7")]))
        };
        var controller = new AuthController(null!) { ControllerContext = new ControllerContext { HttpContext = context } };
        var changes = new UpdateProfileRequest("Alex", "Lee", "test7@example.test", "Al", "invalid", "Pune");
        Assert.IsType<BadRequestObjectResult>(await controller.UpdateProfile(changes, users));
        Assert.IsType<OkObjectResult>(await controller.UpdateProfile(changes with { WorkPhone = "+91 1234567890" }, users));
        Db.ChangeTracker.Clear();
        var profile = await users.GetProfileAsync(7, default);
        Assert.Equal("Al", profile!.PreferredName);
        Assert.Equal("Pune", profile.WorkLocation);
        Assert.Equal("Finance", profile.Department.Name);
        Assert.Equal("Acme", profile.Organization.Name);
    }

    [Fact]
    public async Task OwnerLookupDoesNotCacheStateWhileWaitingForLock()
    {
        Assert.Null(await Requests.GetOwnerIdAsync(6, 2, default));
        Assert.Equal(6L, await Requests.GetOwnerIdAsync(6, 1, default));
        Assert.Empty(Db.ChangeTracker.Entries<LeaveRequest>());
        await Db.LeaveRequests.Where(r => r.Id == 6)
            .ExecuteUpdateAsync(updates => updates.SetProperty(r => r.Status, LeaveStatus.Cancelled));
        var current = await Requests.GetByIdAsync(6, 1);
        Assert.Equal(LeaveStatus.Cancelled, current?.Status);
    }

    [Fact]
    public async Task QueueFiltersByOrganizationAndExcludesSelfBeforeCountingAndPaging()
    {
        foreach (var userId in new long[] { 6, 7, 8 })
        {
            Db.LeaveRequests.Add(new LeaveRequest
            {
                UserId = userId, OrganizationId = 1, LeaveTypeId = 1,
                Status = LeaveStatus.Pending, Reason = "Searchable test request",
                CreatedAt = new DateTime(2026, 12, 1),
            });
        }
        await Db.SaveChangesAsync();
        Db.ChangeTracker.Clear();
        var today = new DateOnly(2026, 12, 1);
        var page = await Requests.GetPageForApproverAsync(6, true, null, "Searchable", 1, today, 2, 1, default);
        Assert.Equal(2, page.TotalCount);
        var item = Assert.Single(page.Items);
        Assert.Equal(8, item.Request.UserId);
        Assert.NotEmpty(item.Request.LeaveType.Name);
        var other = await Requests.GetPageForApproverAsync(6, true, null, null, 2, today, 1, 10, default);
        Assert.Empty(other.Items);
    }

    [Fact]
    public async Task BatchIncludesOnlyRequestedEmployeesAndYearAcrossChunkBoundary()
    {
        var balances = services.GetRequiredService<ILeaveBalanceRepository>();
        long[] ids = [6, .. Enumerable.Range(1000, 499).Select(i => (long)i), 8];
        var rows = await balances.GetTeamForYearAsync(ids, 1, 2026, default);
        Assert.Equal(new long[] { 6, 8 }, rows.Select(b => b.UserId).Distinct().Order().ToArray());
        Assert.Empty(await balances.GetTeamForYearAsync(ids, 1, 2025, default));
        Assert.Empty(await balances.GetTeamForYearAsync(ids, 2, 2026, default));
        Assert.Empty(await balances.GetTeamForYearAsync([], 1, 2026, default));
    }
}
