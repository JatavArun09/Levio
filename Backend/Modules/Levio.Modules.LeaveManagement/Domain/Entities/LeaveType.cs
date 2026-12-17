using Levio.SharedKernel.Domain;

namespace Levio.Modules.LeaveManagement.Domain.Entities
{
    public class LeaveType : BaseEntity
    {
        public string Name { get; set; } = string.Empty;

        public string Code { get; set; } = string.Empty;
        public bool? AllowHalfDay { get; set; }
        public bool? CountCalendarDays { get; set; }
        public int? MaxDaysPerRequest { get; set; }
        public int? NoticeDays { get; set; }

        public int DefaultDaysPerYear { get; set; }

        public long OrganizationId { get; set; }

        public bool IsActive { get; set; }

        public ICollection<LeaveBalance> LeaveBalances { get; set; }
            = new List<LeaveBalance>();

        public ICollection<LeaveRequest> LeaveRequests { get; set; }
            = new List<LeaveRequest>();
    }
}
