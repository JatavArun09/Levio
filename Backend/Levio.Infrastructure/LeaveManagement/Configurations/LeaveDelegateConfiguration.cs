using Levio.Modules.LeaveManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Levio.Infrastructure.LeaveManagement.Configurations
{
    public class LeaveDelegateConfiguration : IEntityTypeConfiguration<LeaveDelegate>
    {
        public void Configure(EntityTypeBuilder<LeaveDelegate> builder)
        {
            builder.ToTable("LeaveDelegates");

            builder.HasKey(x => x.Id);

            builder.Property(x => x.OrganizationId).IsRequired();
            builder.Property(x => x.UserId).IsRequired();
            builder.Property(x => x.DelegateUserId).IsRequired();
            builder.Property(x => x.Reason).HasMaxLength(500);

            builder.HasIndex(x => new { x.OrganizationId, x.UserId, x.StartDate, x.EndDate });
            builder.HasIndex(x => x.DelegateUserId);
        }
    }
}
