using Levio.SharedKernel.Domain;

namespace Levio.Modules.LeaveManagement.Domain.Entities
{
    public class Holiday : BaseEntity
    {
        public DateOnly Date { get; set; }

        public string Name { get; set; } = string.Empty;

        public long OrganizationId { get; set; }
    }
}
