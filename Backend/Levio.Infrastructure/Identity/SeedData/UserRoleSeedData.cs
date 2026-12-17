using Levio.Modules.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using System;
using System.Collections.Generic;
using System.Text;

namespace Levio.Infrastructure.Identity.SeedData
{
    public class UserRoleSeedData :IEntityTypeConfiguration<UserRole>
    {
        public void Configure(EntityTypeBuilder<UserRole> builder)
        {
            builder.HasData(
                new UserRole
                {
                    Id = 1,
                    UserId = 1,
                    RoleId = 3
                },
                new UserRole
                {
                    Id = 2,
                    UserId = 3,
                    RoleId = 3
                },
                new UserRole
                {
                    Id = 3,
                    UserId = 4,
                    RoleId = 2
                },
                new UserRole
                {
                    Id = 4,
                    UserId = 5,
                    RoleId = 1
                },
                new UserRole
                {
                    Id = 5,
                    UserId = 6,
                    RoleId = 2
                },
                new UserRole
                {
                    Id = 6,
                    UserId = 7,
                    RoleId = 1
                },
                new UserRole
                {
                    Id = 7,
                    UserId = 8,
                    RoleId = 1
                }
            );
        }
    }
}
