using Levio.Modules.Auditing.Domain.Entities;
using System.Threading.Tasks;

namespace Levio.Modules.Auditing.Domain.Repositories;

public interface IAuditLogRepository
{
    Task AddAsync(AuditLog log);
}
