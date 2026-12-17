using Levio.SharedKernel.Domain;

namespace Levio.Modules.LeaveManagement.Domain.Entities
{
    public class LeaveDelegate : BaseEntity
    {
        public long OrganizationId { get; set; }
        public long UserId { get; set; }
        public long DelegateUserId { get; set; }
        public DateOnly StartDate { get; set; }
        public DateOnly EndDate { get; set; }
        public string Reason { get; set; } = string.Empty;
        public bool IsActive { get; set; } = true;
    }
}
