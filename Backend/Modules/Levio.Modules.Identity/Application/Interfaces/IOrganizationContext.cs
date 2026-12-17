using Microsoft.AspNetCore.Http;
using System.Security.Claims;

namespace Levio.Modules.Identity.Application.Interfaces
{
    public interface IOrganizationContext
    {
        long? OrganizationId { get; }
        bool IsAuthenticated { get; }
    }

    public sealed class HttpOrganizationContext : IOrganizationContext
    {
        private readonly IHttpContextAccessor _httpContextAccessor;

        public HttpOrganizationContext(IHttpContextAccessor httpContextAccessor)
        {
            _httpContextAccessor = httpContextAccessor;
        }

        public long? OrganizationId
        {
            get
            {
                var user = _httpContextAccessor.HttpContext?.User;
                if (user == null || !user.Identity?.IsAuthenticated == true) return null;
                var orgId = user.FindFirstValue("organizationId");
                return long.TryParse(orgId, out var id) ? id : null;
            }
        }

        public bool IsAuthenticated =>
            _httpContextAccessor.HttpContext?.User?.Identity?.IsAuthenticated == true;
    }
}
