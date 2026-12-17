using Levio.Modules.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using System;

namespace Levio.Infrastructure.Identity.SeedData
{
    public class OrganizationUserSeedData : IEntityTypeConfiguration<OrganizationUser>
    {
        public void Configure(EntityTypeBuilder<OrganizationUser> builder)
        {
            builder.HasData(
                new OrganizationUser { Id = 1, OrganizationId = 1, UserId = 1, IsPrimary = true, JoinedAt = new DateTime(2026, 6, 1) },
                new OrganizationUser { Id = 2, OrganizationId = 1, UserId = 3, IsPrimary = true, JoinedAt = new DateTime(2026, 6, 1) },
                new OrganizationUser { Id = 3, OrganizationId = 1, UserId = 4, IsPrimary = true, JoinedAt = new DateTime(2026, 6, 1) },
                new OrganizationUser { Id = 4, OrganizationId = 1, UserId = 5, IsPrimary = true, JoinedAt = new DateTime(2026, 6, 1) },
                new OrganizationUser { Id = 5, OrganizationId = 1, UserId = 6, IsPrimary = true, JoinedAt = new DateTime(2026, 6, 1) },
                new OrganizationUser { Id = 6, OrganizationId = 1, UserId = 7, IsPrimary = true, JoinedAt = new DateTime(2026, 6, 1) },
                new OrganizationUser { Id = 7, OrganizationId = 1, UserId = 8, IsPrimary = true, JoinedAt = new DateTime(2026, 6, 1) },
                new OrganizationUser { Id = 8, OrganizationId = 1, UserId = 9, IsPrimary = true, JoinedAt = new DateTime(2026, 6, 1) }
            );
        }
    }
}
