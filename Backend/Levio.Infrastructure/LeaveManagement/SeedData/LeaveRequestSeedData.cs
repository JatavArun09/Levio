using Levio.Modules.Identity.Domain.Entities;
using Levio.Modules.LeaveManagement.Domain.Entities;
using Levio.Modules.LeaveManagement.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using System;

namespace Levio.Infrastructure.LeaveManagement.SeedData
{
    public class LeaveRequestSeedData : IEntityTypeConfiguration<LeaveRequest>
    {
        public void Configure(EntityTypeBuilder<LeaveRequest> builder)
        {
            builder.HasData(
                new LeaveRequest
                {
                    Id = 6,
                    UserId = 6,
                    LeaveTypeId = 1,
                    OrganizationId = 1,
                    StartDate = new DateOnly(2026, 11, 5),
                    EndDate = new DateOnly(2026, 11, 5),
                    NumberOfDays = 1,
                    IsHalfDay = false,
                    HalfDayType = null,
                    Reason = "Personal work",
                    Status = LeaveStatus.Pending,
                    RejectionComment = null,
                    ApprovedAt = null,
                    ApprovedByUserId = null,
                    CreatedAt = new DateTime(2026, 11, 1),
                    UpdatedAt = new DateTime(2026, 11, 1)
                },
                new LeaveRequest
                {
                    Id = 7,
                    UserId = 7,
                    LeaveTypeId = 2,
                    OrganizationId = 1,
                    StartDate = new DateOnly(2026, 11, 10),
                    EndDate = new DateOnly(2026, 11, 10),
                    NumberOfDays = 1,
                    IsHalfDay = false,
                    HalfDayType = null,
                    Reason = "Sick leave",
                    Status = LeaveStatus.Approved,
                    RejectionComment = null,
                    ApprovedAt = new DateTime(2026, 11, 1),
                    ApprovedByUserId = 1,
                    CreatedAt = new DateTime(2026, 11, 1),
                    UpdatedAt = new DateTime(2026, 11, 1)
                },
                new LeaveRequest
                {
                    Id = 8,
                    UserId = 8,
                    LeaveTypeId = 3,
                    OrganizationId = 1,
                    StartDate = new DateOnly(2026, 11, 15),
                    EndDate = new DateOnly(2026, 11, 16),
                    NumberOfDays = 2,
                    IsHalfDay = false,
                    HalfDayType = null,
                    Reason = "Family trip",
                    Status = LeaveStatus.Draft,
                    RejectionComment = null,
                    ApprovedAt = null,
                    ApprovedByUserId = null,
                    CreatedAt = new DateTime(2026, 11, 2),
                    UpdatedAt = new DateTime(2026, 11, 2)
                }
            );
        }
    }
}
