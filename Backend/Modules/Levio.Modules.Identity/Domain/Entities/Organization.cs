using Levio.SharedKernel.Domain;
using System.Collections.Generic;

namespace Levio.Modules.Identity.Domain.Entities
{
    public class Organization : BaseEntity
    {
        public string Name { get; set; } = string.Empty;
        public string Code { get; set; } = string.Empty;
        public string? Domain { get; set; }
        public string? ContactEmail { get; set; }
        public string? ContactPhone { get; set; }
        public string? Address { get; set; }
        public string? City { get; set; }
        public string? Country { get; set; }
        public string TimeZoneId { get; set; } = "UTC";
        public int LeaveYearStartMonth { get; set; } = 1;
        public int MaxEmployees { get; set; } = 100;
        public string Plan { get; set; } = "Free";
        public bool IsActive { get; set; } = true;
        public string SettingsJson { get; set; } = "{}";
        public ICollection<User> Users { get; set; } = new List<User>();
        public ICollection<Department> Departments { get; set; } = new List<Department>();
        public ICollection<OrganizationUser> OrganizationUsers { get; set; } = new List<OrganizationUser>();
    }
}
