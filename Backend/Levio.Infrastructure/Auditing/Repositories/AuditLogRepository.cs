using Levio.Modules.Auditing.Domain.Entities;
using Levio.Modules.Auditing.Domain.Repositories;
using Levio.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Levio.Infrastructure.Auditing.Repositories;

internal sealed class AuditLogRepository(ApplicationDbContext db) : IAuditLogRepository
{
    public async Task AddAsync(AuditLog log)
    {
        await db.AuditLogs.AddAsync(log);
        await db.SaveChangesAsync();
    }
}
