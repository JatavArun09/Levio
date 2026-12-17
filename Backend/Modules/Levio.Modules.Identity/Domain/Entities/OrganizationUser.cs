using Levio.SharedKernel.Domain;
using System;

namespace Levio.Modules.Identity.Domain.Entities
{
    public class OrganizationUser : BaseEntity
    {
        public long OrganizationId { get; set; }
        public long UserId { get; set; }
        public bool IsPrimary { get; set; } = false;
        public DateTime JoinedAt { get; set; } = DateTime.UtcNow;
        public Organization Organization { get; set; } = null!;
        public User User { get; set; } = null!;
    }
}
