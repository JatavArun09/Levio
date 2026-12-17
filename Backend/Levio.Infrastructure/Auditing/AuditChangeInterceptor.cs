using System.Security.Claims;
using System.Text.Json;
using System.Text.Json.Serialization;
using Levio.Infrastructure.Data;
using Levio.Modules.Auditing.Domain.Entities;
using Levio.Modules.LeaveManagement.Domain.Entities;
using Levio.SharedKernel.Domain;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Logging;

namespace Levio.Infrastructure.Auditing;

/// <summary>
/// Captures LeaveRequest, LeaveBalance and Holiday mutations and writes AuditLog rows.
/// Records are captured before the store round trip (old/new values) and finalized
/// with generated keys after it; audit rows are written by a guarded follow-up save
/// so an audit failure can never fail the business write.
/// </summary>
internal sealed class AuditChangeInterceptor(IHttpContextAccessor httpContextAccessor, TimeProvider clock,
    ILogger<AuditChangeInterceptor> logger) : SaveChangesInterceptor
{
    private static readonly HashSet<Type> AuditedEntities =
    [
        typeof(LeaveRequest), typeof(LeaveBalance), typeof(Holiday)
    ];

    private static readonly JsonSerializerOptions SerializerOptions = new()
    {
        Converters = { new JsonStringEnumConverter() }
    };

    private readonly List<(EntityEntry Entry, AuditLog Record)> pending = [];
    private bool writingAudit;

    public override InterceptionResult<int> SavingChanges(DbContextEventData eventData,
        InterceptionResult<int> result)
    {
        if (!writingAudit) Capture(eventData.Context);
        return base.SavingChanges(eventData, result);
    }

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(DbContextEventData eventData,
        InterceptionResult<int> result, CancellationToken cancellationToken = default)
    {
        if (!writingAudit) Capture(eventData.Context);
        return base.SavingChangesAsync(eventData, result, cancellationToken);
    }

    public override int SavedChanges(SaveChangesCompletedEventData eventData, int result)
    {
        if (!writingAudit) WriteAudits(eventData.Context);
        return base.SavedChanges(eventData, result);
    }

    public override async ValueTask<int> SavedChangesAsync(SaveChangesCompletedEventData eventData, int result,
        CancellationToken cancellationToken = default)
    {
        if (!writingAudit) await WriteAuditsAsync(eventData.Context, cancellationToken);
        return await base.SavedChangesAsync(eventData, result, cancellationToken);
    }

    private void Capture(DbContext? context)
    {
        if (context is null) return;
        pending.Clear();
        try
        {
            var (userId, ipAddress, correlationId) = RequestInfo();
            var now = clock.GetUtcNow().UtcDateTime;
            foreach (var entry in context.ChangeTracker.Entries())
            {
                if (entry.State is not (EntityState.Added or EntityState.Modified or EntityState.Deleted)) continue;
                if (!AuditedEntities.Contains(entry.Metadata.ClrType)) continue;

                var softDeleted = entry.State == EntityState.Modified
                    && entry.Properties.Any(p => p.Metadata.Name == nameof(BaseEntity.IsDeleted)
                        && p.IsModified && p.CurrentValue is true);
                var action = entry.State switch
                {
                    EntityState.Added => "Create",
                    _ when entry.State == EntityState.Deleted || softDeleted => "Delete",
                    _ => "Update"
                };

                var oldValues = entry.State == EntityState.Added ? null : Serialize(entry, original: true);
                var newValues = entry.State == EntityState.Deleted ? null : Serialize(entry, original: false);
                if (action == "Update" && oldValues is null && newValues is null) continue;

                pending.Add((entry, new AuditLog
                {
                    UserId = userId,
                    Action = action,
                    EntityName = entry.Metadata.ClrType.Name,
                    EntityId = string.Empty,
                    OldValues = oldValues,
                    NewValues = newValues,
                    IpAddress = ipAddress,
                    CorrelationId = correlationId,
                    CreatedAt = now,
                    UpdatedAt = now
                }));
            }
        }
        catch (Exception ex)
        {
            pending.Clear();
            logger.LogWarning(ex, "Audit capture failed; the business write continues without audit entries.");
        }
    }

    private void WriteAudits(DbContext? context)
    {
        if (context is null || pending.Count == 0) return;
        writingAudit = true;
        try
        {
            Stage(context);
            context.SaveChanges();
        }
        catch (Exception ex)
        {
            DetachStaged(context);
            logger.LogWarning(ex, "Audit write failed; the business write is already committed.");
        }
        finally
        {
            pending.Clear();
            writingAudit = false;
        }
    }

    private async ValueTask WriteAuditsAsync(DbContext? context, CancellationToken ct)
    {
        if (context is null || pending.Count == 0) return;
        writingAudit = true;
        try
        {
            Stage(context);
            await context.SaveChangesAsync(ct);
        }
        catch (Exception ex)
        {
            DetachStaged(context);
            logger.LogWarning(ex, "Audit write failed; the business write is already committed.");
        }
        finally
        {
            pending.Clear();
            writingAudit = false;
        }
    }

    private void Stage(DbContext context)
    {
        foreach (var (entry, record) in pending)
        {
            record.EntityId = entry.Properties.FirstOrDefault(p => p.Metadata.Name == nameof(BaseEntity.Id))
                ?.CurrentValue?.ToString() ?? string.Empty;
            context.Set<AuditLog>().Add(record);
        }
    }

    private void DetachStaged(DbContext context)
    {
        foreach (var added in context.ChangeTracker.Entries<AuditLog>()
            .Where(e => e.State == EntityState.Added).ToList())
            added.State = EntityState.Detached;
    }

    private static string? Serialize(EntityEntry entry, bool original)
    {
        var values = new Dictionary<string, object?>();
        foreach (var property in entry.Properties)
        {
            var name = property.Metadata.Name;
            if (entry.State == EntityState.Added)
            {
                if (name == nameof(BaseEntity.Id)) continue;
                if (property.CurrentValue is not null) values[name] = property.CurrentValue;
            }
            else if (property.IsModified)
            {
                if (name == nameof(BaseEntity.UpdatedAt)) continue;
                var value = original ? property.OriginalValue : property.CurrentValue;
                values[name] = value;
            }
        }
        return values.Count == 0 ? null : JsonSerializer.Serialize(values, SerializerOptions);
    }

    private (long? UserId, string IpAddress, string CorrelationId) RequestInfo()
    {
        var context = httpContextAccessor.HttpContext;
        if (context is null) return (null, string.Empty, string.Empty);
        var userId = long.TryParse(context.User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? context.User.FindFirstValue("sub"), out var id) && id > 0 ? id : (long?)null;
        return (userId, context.Connection.RemoteIpAddress?.ToString() ?? string.Empty, context.TraceIdentifier);
    }
}
