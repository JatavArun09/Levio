using Levio.Modules.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Levio.Infrastructure.Identity.Configurations
{
    public class OrganizationUserConfiguration : IEntityTypeConfiguration<OrganizationUser>
    {
        public void Configure(EntityTypeBuilder<OrganizationUser> builder)
        {
            builder.ToTable("OrganizationUsers");

            builder.HasKey(x => x.Id);

            builder.Property(x => x.JoinedAt)
                .IsRequired();

            builder.HasIndex(x => new { x.OrganizationId, x.UserId }).IsUnique();

            builder.HasOne(x => x.Organization)
                .WithMany(x => x.OrganizationUsers)
                .HasForeignKey(x => x.OrganizationId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.HasOne(x => x.User)
                .WithMany(x => x.OrganizationUsers)
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        }
    }
}
