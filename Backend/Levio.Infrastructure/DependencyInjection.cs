using Levio.Infrastructure.Auditing;
using Levio.Infrastructure.Auditing.Repositories;
using Levio.Infrastructure.Data;
using Levio.Infrastructure.Identity.Repositories;
using Levio.Infrastructure.Shared.Repositories;
using Levio.Infrastructure.LeaveManagement.Repositories;
using Levio.Modules.Auditing.Domain.Repositories;
using Levio.Modules.LeaveManagement.Domain.Repositories;
using Levio.Modules.Identity.Domain.Repositories;
using Levio.SharedKernel.Persistence;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Levio.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddHttpContextAccessor();
        services.AddScoped<AuditChangeInterceptor>();
        services.AddDbContext<ApplicationDbContext>((sp, options) => options
            .UseSqlServer(configuration.GetConnectionString("DefaultConnection"))
            .AddInterceptors(sp.GetRequiredService<AuditChangeInterceptor>()));
        services.AddScoped(typeof(IRepository<>), typeof(Repository<>));
        services.AddScoped<IUnitOfWork, UnitOfWork>();
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IRefreshTokenRepository, RefreshTokenRepository>();
        services.AddScoped<ILeaveRequestRepository, LeaveRequestRepository>();
        services.AddScoped<ILeaveBalanceRepository, LeaveBalanceRepository>();
        services.AddScoped<ILeaveTypeRepository, LeaveTypeRepository>();
        services.AddScoped<IHolidayRepository, HolidayRepository>();
        services.AddScoped<ILeaveWriteScope, LeaveWriteScope>();
        services.AddScoped<IAuditLogRepository, AuditLogRepository>();
        return services;
    }
}
