using Levio.SharedKernel.Domain;

namespace Levio.Modules.LeaveManagement.Domain.Entities
{
    public class ApprovalRule : BaseEntity
    {
        public long OrganizationId { get; set; }
        public long LeaveTypeId { get; set; }
        public int MinDays { get; set; }
        public int MaxDays { get; set; }
        public int ApproverLevel { get; set; } // 1 = Manager, 2 = HRAdmin
        public string ApproverRole { get; set; } = string.Empty;
        public bool IsAutoEscalate { get; set; } = false;
        public int EscalateAfterHours { get; set; } = 24;
        public bool IsActive { get; set; } = true;
    }
}
