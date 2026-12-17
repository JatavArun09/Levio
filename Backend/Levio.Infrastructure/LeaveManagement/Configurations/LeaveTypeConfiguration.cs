using Levio.Modules.LeaveManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Levio.Infrastructure.LeaveManagement.Configurations
{
    public class LeaveTypeConfiguration:IEntityTypeConfiguration<LeaveType>
    {
        public void Configure(Microsoft.EntityFrameworkCore.Metadata.Builders.EntityTypeBuilder<LeaveType> builder)
        {
            builder.ToTable("LeaveTypes");

            builder.HasKey(x => x.Id);

            builder.Property(x => x.Code).HasMaxLength(16).IsRequired();

            builder.Property(x => x.Name)
                .HasMaxLength(100)
                .IsRequired();

            builder.Property(x => x.OrganizationId)
                .IsRequired();

            builder.HasIndex(x => new { x.Code, x.OrganizationId })
                .IsUnique().HasFilter("[IsDeleted] = 0");
        }

    }
}
