using Levio.Modules.LeaveManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Levio.Infrastructure.LeaveManagement.Configurations
{
    public class ApprovalRuleConfiguration : IEntityTypeConfiguration<ApprovalRule>
    {
        public void Configure(EntityTypeBuilder<ApprovalRule> builder)
        {
            builder.ToTable("ApprovalRules");

            builder.HasKey(x => x.Id);

            builder.Property(x => x.OrganizationId).IsRequired();
            builder.Property(x => x.LeaveTypeId).IsRequired();
            builder.Property(x => x.ApproverRole).HasMaxLength(50).IsRequired();

            builder.HasIndex(x => new { x.OrganizationId, x.LeaveTypeId, x.ApproverLevel })
                .IsUnique().HasFilter("[IsDeleted] = 0");

            builder.HasOne<LeaveType>()
                .WithMany()
                .HasForeignKey(x => x.LeaveTypeId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
