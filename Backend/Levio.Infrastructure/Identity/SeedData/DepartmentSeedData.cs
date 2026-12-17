using Levio.Modules.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Levio.Infrastructure.Identity.SeedData
{
    public class DepartmentSeedData : IEntityTypeConfiguration<Department>
    {
        public void Configure(EntityTypeBuilder<Department> builder)
        {
            builder.HasData(
                new Department
                {
                    Id = 1,
                    Name = "Administration",
                    Description = "System Administration",
                    ManagerId = null,
                    OrganizationId = 1,
                    CreatedAt = new DateTime(2026, 6, 1)
                },
                new Department
                {
                    Id = 2,
                    Name = "Human Resources",
                    Description = "Human Resources Department",
                    ManagerId = 6,
                    OrganizationId = 1,
                    CreatedAt = new DateTime(2026, 6, 1)
                },
                new Department
                {
                    Id = 3,
                    Name = "Engineering",
                    Description = "Engineering Department",
                    ManagerId = 6,
                    OrganizationId = 1,
                    CreatedAt = new DateTime(2026, 6, 1)
                },
                new Department
                {
                    Id = 4,
                    Name = "Finance",
                    Description = "Finance Department",
                    ManagerId = 6,
                    OrganizationId = 1,
                    CreatedAt = new DateTime(2026, 6, 1)
                });
        }
    }
}
