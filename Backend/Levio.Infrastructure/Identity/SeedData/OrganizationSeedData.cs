using Levio.Modules.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using System;

namespace Levio.Infrastructure.Identity.SeedData
{
    public class OrganizationSeedData : IEntityTypeConfiguration<Organization>
    {
        public void Configure(EntityTypeBuilder<Organization> builder)
        {
            builder.HasData(
                new Organization
                {
                    Id = 1,
                    Name = "Levio Demo Corp",
                    Code = "LEVIO001",
                    Domain = "levio.dev",
                    ContactEmail = "hr@levio.dev",
                    ContactPhone = "+1-555-0100",
                    Address = "123 Business Ave",
                    City = "New York",
                    Country = "USA",
                    TimeZoneId = "Eastern Standard Time",
                    LeaveYearStartMonth = 1,
                    MaxEmployees = 500,
                    Plan = "Professional",
                    IsActive = true,
                    SettingsJson = "{\"enableEmailNotifications\":true,\"enableAutoAccrual\":true,\"workWeekStartDay\":1}",
                    CreatedAt = new DateTime(2026, 6, 1)
                });
        }
    }
}
