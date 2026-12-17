using Levio.Modules.Identity.Domain.Entities;
using Levio.Modules.LeaveManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using System;

namespace Levio.Infrastructure.LeaveManagement.SeedData
{
    public class LeaveBalanceSeedData : IEntityTypeConfiguration<LeaveBalance>
    {
        public void Configure(EntityTypeBuilder<LeaveBalance> builder)
        {
            builder.HasData(
                // User 6 has seeded pending request #6 (1 day CL) — remaining must be net of it.
                new LeaveBalance { Id = 9, UserId = 6, LeaveTypeId = 1, OrganizationId = 1, Year = 2026, AllocatedDays = 12, UsedDays = 0, RemainingDays = 11, CreatedAt = new DateTime(2026, 1, 1), UpdatedAt = new DateTime(2026, 1, 1) },
                new LeaveBalance { Id = 10, UserId = 6, LeaveTypeId = 2, OrganizationId = 1, Year = 2026, AllocatedDays = 12, UsedDays = 0, RemainingDays = 12, CreatedAt = new DateTime(2026, 1, 1), UpdatedAt = new DateTime(2026, 1, 1) },
                new LeaveBalance { Id = 11, UserId = 6, LeaveTypeId = 3, OrganizationId = 1, Year = 2026, AllocatedDays = 18, UsedDays = 0, RemainingDays = 18, CreatedAt = new DateTime(2026, 1, 1), UpdatedAt = new DateTime(2026, 1, 1) },
                new LeaveBalance { Id = 12, UserId = 6, LeaveTypeId = 4, OrganizationId = 1, Year = 2026, AllocatedDays = 0, UsedDays = 0, RemainingDays = 0, CreatedAt = new DateTime(2026, 1, 1), UpdatedAt = new DateTime(2026, 1, 1) },

                // User 7 has seeded approved request #7 (1 day SL) — used 1, remaining net of it.
                new LeaveBalance { Id = 13, UserId = 7, LeaveTypeId = 1, OrganizationId = 1, Year = 2026, AllocatedDays = 12, UsedDays = 0, RemainingDays = 12, CreatedAt = new DateTime(2026, 1, 1), UpdatedAt = new DateTime(2026, 1, 1) },
                new LeaveBalance { Id = 14, UserId = 7, LeaveTypeId = 2, OrganizationId = 1, Year = 2026, AllocatedDays = 12, UsedDays = 1, RemainingDays = 11, CreatedAt = new DateTime(2026, 1, 1), UpdatedAt = new DateTime(2026, 1, 1) },
                new LeaveBalance { Id = 15, UserId = 7, LeaveTypeId = 3, OrganizationId = 1, Year = 2026, AllocatedDays = 18, UsedDays = 0, RemainingDays = 18, CreatedAt = new DateTime(2026, 1, 1), UpdatedAt = new DateTime(2026, 1, 1) },
                new LeaveBalance { Id = 16, UserId = 7, LeaveTypeId = 4, OrganizationId = 1, Year = 2026, AllocatedDays = 0, UsedDays = 0, RemainingDays = 0, CreatedAt = new DateTime(2026, 1, 1), UpdatedAt = new DateTime(2026, 1, 1) },

                new LeaveBalance { Id = 17, UserId = 8, LeaveTypeId = 1, OrganizationId = 1, Year = 2026, AllocatedDays = 12, UsedDays = 0, RemainingDays = 12, CreatedAt = new DateTime(2026, 1, 1), UpdatedAt = new DateTime(2026, 1, 1) },
                new LeaveBalance { Id = 18, UserId = 8, LeaveTypeId = 2, OrganizationId = 1, Year = 2026, AllocatedDays = 12, UsedDays = 0, RemainingDays = 12, CreatedAt = new DateTime(2026, 1, 1), UpdatedAt = new DateTime(2026, 1, 1) },
                new LeaveBalance { Id = 19, UserId = 8, LeaveTypeId = 3, OrganizationId = 1, Year = 2026, AllocatedDays = 18, UsedDays = 0, RemainingDays = 18, CreatedAt = new DateTime(2026, 1, 1), UpdatedAt = new DateTime(2026, 1, 1) },
                new LeaveBalance { Id = 20, UserId = 8, LeaveTypeId = 4, OrganizationId = 1, Year = 2026, AllocatedDays = 0, UsedDays = 0, RemainingDays = 0, CreatedAt = new DateTime(2026, 1, 1), UpdatedAt = new DateTime(2026, 1, 1) }
            );
        }
    }
}
