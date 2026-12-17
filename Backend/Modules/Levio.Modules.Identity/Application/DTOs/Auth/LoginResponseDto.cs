using System.Text.Json.Serialization;

namespace Levio.Modules.Identity.Application.DTOs.Auth
{
    public class LoginResponseDto
    {
        public string AccessToken { get; set; } = string.Empty;
        [JsonIgnore]
        public string RefreshToken { get; internal set; } = string.Empty;
        public DateTime ExpiresAt { get; set; }
        /// <summary>When the refresh cookie itself expires (refresh-token lifetime, not access-token).</summary>
        [JsonIgnore]
        public DateTime RefreshExpiresAt { get; internal set; }
        public UserInfoDto User { get; set; } = null!;
    }
}
