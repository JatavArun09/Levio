using Levio.Modules.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Levio.Infrastructure.Identity.SeedData
{
    public class UserSeedData:IEntityTypeConfiguration<User>
    {
        public void Configure(EntityTypeBuilder<User> builder)
        {
            builder.HasData(
                new User
                {
                    Id = 1,
                    EmployeeCode = "HR002",
                    FirstName = "Arun",
                    LastName = "Jatav",
                    Email = "user.hr@levio.com",
                    PasswordHash = "AQAAAAIAAYagAAAAEFt/U18j9dk2PfKI/Yia2XsjfTh4+88gD5yIdCdJvizjysq8AN+7rHsv/XN+uXQciQ==",
                    DepartmentId = 1,
                    OrganizationId = 1,
                    IsActive = true,
                    CreatedAt = new DateTime(2026, 6, 1)
                },
                new User
                {
                    Id = 3,
                    EmployeeCode = "HR001",
                    FirstName = "System",
                    LastName = "Administrator",
                    Email = "hr.admin@levio.dev",
                    PasswordHash = "AQAAAAIAAYagAAAAEKgQz5KV+qyBcKbPNSyYW/oJB1PHz9xjeesNBDyKRdCtoBfqyYnAQWh7rdw53757hQ==",
                    DepartmentId = 1,
                    OrganizationId = 1,
                    IsActive = true,
                    CreatedAt = new DateTime(2026, 6, 1)
                },
                new User
                {
                    Id = 4,
                    EmployeeCode = "MGR001",
                    FirstName = "Test",
                    LastName = "Manager",
                    Email = "manager@levio.dev",
                    PasswordHash = "AQAAAAIAAYagAAAAEHih3coGoRmful3MJaMRsNAxP3s5r4IcOq+PXt63w7PoV1X1BtLCNZzpocDVLK/7uQ==",
                    DepartmentId = 1,
                    OrganizationId = 1,
                    IsActive = true,
                    CreatedAt = new DateTime(2026, 6, 1)
                },
                new User
                {
                    Id = 5,
                    EmployeeCode = "EMP100",
                    FirstName = "Test",
                    LastName = "Employee",
                    Email = "employee@levio.dev",
                    PasswordHash = "AQAAAAIAAYagAAAAEEI00vQgTM8K1IJYA/7THtz1oZkDa9idPZ22Gc+AKywqWJWOnbEOAAL0u8UasNsRKA==",
                    DepartmentId = 1,
                    OrganizationId = 1,
                    IsActive = true,
                    CreatedAt = new DateTime(2026, 6, 1)
                },
                new User
                {
                    Id = 6,
                    EmployeeCode = "SRH001",
                    FirstName = "Sarah",
                    LastName = "Connor",
                    Email = "sarah.connor@levio.com",
                    PasswordHash = "AQAAAAIAAYagAAAAEJkK4a9dEEmhf8+EkoGKLwvEdcumKuugkZnCI/RDAjz0r4wDtSjSq2MramWV9aahtg==",
                    DepartmentId = 2,
                    OrganizationId = 1,
                    IsActive = true,
                    CreatedAt = new DateTime(2026, 6, 1)
                },
                new User
                {
                    Id = 7,
                    EmployeeCode = "EMP002",
                    FirstName = "Mike",
                    LastName = "Ross",
                    Email = "mike.ross@levio.com",
                    PasswordHash = "AQAAAAIAAYagAAAAEJVyciZHV+pO9lbs0iHjdT9oFsyG7hSgcFS9T+9F7QooMfPKQ0lCHI680MKE9Iy94Q==",
                    DepartmentId = 3,
                    OrganizationId = 1,
                    IsActive = true,
                    CreatedAt = new DateTime(2026, 6, 1)
                },
                new User
                {
                    Id = 8,
                    EmployeeCode = "EMP003",
                    FirstName = "Lisa",
                    LastName = "Simpson",
                    Email = "lisa.simpson@levio.com",
                    PasswordHash = "AQAAAAIAAYagAAAAEJVyciZHV+pO9lbs0iHjdT9oFsyG7hSgcFS9T+9F7QooMfPKQ0lCHI680MKE9Iy94Q==",
                    DepartmentId = 4,
                    OrganizationId = 1,
                    IsActive = true,
                    CreatedAt = new DateTime(2026, 6, 1)
                }
            );
        }
    }
}
