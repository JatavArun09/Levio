using Levio.Modules.Identity.Application.DTOs.Auth;
using Levio.Modules.Identity.Application.Interfaces;
using Levio.Modules.Identity.Application.Services;
using Levio.Modules.Identity.Domain.Entities;
using Levio.Modules.Identity.Domain.Repositories;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System.Security.Claims;

namespace Levio.Modules.Identity.Presentation.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private const string RefreshCookieName = "__Host-levio-refresh";
        private readonly IAuthService _authService;

        public AuthController(IAuthService authService)
        {
            _authService = authService;
        }

        [HttpPost("login")]
        [AllowAnonymous]
        [EnableRateLimiting("authentication")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        public async Task<IActionResult> Login(
            [FromBody] LoginRequestDto request)
        {
            var result = await _authService.LoginAsync(request);

            SetRefreshCookie(result.RefreshToken, result.RefreshExpiresAt);
            return Ok(result);
        }

        [HttpPost("refresh-token")]
        [AllowAnonymous]
        [EnableRateLimiting("authentication")]
        public async Task<IActionResult> RefreshToken()
        {
            var result = await _authService.RefreshTokenAsync(GetRefreshToken());
            SetRefreshCookie(result.RefreshToken, result.RefreshExpiresAt);
            return Ok(result);
        }

        [HttpPost("logout")]
        [AllowAnonymous]
        public async Task<IActionResult> Logout()
        {
            await _authService.LogoutAsync(GetRefreshToken());
            Response.Cookies.Delete(RefreshCookieName, new CookieOptions { Path = "/", Secure = true, SameSite = SameSiteMode.Strict });

            return NoContent();
        }

        [HttpGet("me")]
        [Authorize]
        public async Task<IActionResult> Me([FromServices] IUserRepository users)
        {
            var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
            var roles = User.FindAll(ClaimTypes.Role).Select(role => role.Value).ToList();
            if (long.TryParse(userIdStr, out var userId))
            {
                var user = await users.GetProfileAsync(userId, HttpContext.RequestAborted);
                if (user is not null && user.IsActive && !user.IsDeleted)
                {
                    return Ok(new
                    {
                        id = userIdStr,
                        email = user.Email,
                        firstName = user.FirstName,
                        lastName = user.LastName,
                        fullName = $"{user.FirstName} {user.LastName}".Trim(),
                        employeeCode = user.EmployeeCode,
                        user.PreferredName,
                        user.WorkPhone,
                        user.WorkLocation,
                        organizationName = user.Organization.Name,
                        departmentName = user.Department.Name,
                        managerName = user.Department.Manager is { IsDeleted: false, IsActive: true } manager
                            && manager.OrganizationId == user.OrganizationId ? $"{manager.FirstName} {manager.LastName}" : null,
                        dateOfJoining = user.DateOfJoining == default ? (DateOnly?)null : DateOnly.FromDateTime(user.DateOfJoining),
                        roles
                    });
                }
            }
            return Unauthorized();
        }

        [HttpPut("me")]
        [Authorize]
        public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequest request, [FromServices] IUserRepository users)
        {
            var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (userIdStr is null || !long.TryParse(userIdStr, out var userId)) return Unauthorized();
            var user = await users.GetUserWithRolesAsync(userId);
            if (user is null) return NotFound();

            var firstName = request.FirstName?.Trim() ?? string.Empty;
            var lastName = request.LastName?.Trim() ?? string.Empty;
            var email = request.Email?.Trim() ?? string.Empty;
            if (firstName.Length == 0 || firstName.Length > 100 || firstName.Contains('<') || firstName.Contains('>'))
                return BadRequest(new { success = false, message = "First name is required (max 100 plain-text characters).", data = (object?)null, errors = new[] { "First name is required (max 100 plain-text characters)." } });
            if (lastName.Length == 0 || lastName.Length > 100 || lastName.Contains('<') || lastName.Contains('>'))
                return BadRequest(new { success = false, message = "Last name is required (max 100 plain-text characters).", data = (object?)null, errors = new[] { "Last name is required (max 100 plain-text characters)." } });
            if (email.Length == 0 || email.Length > 255 || !System.Net.Mail.MailAddress.TryCreate(email, out var parsed) || parsed.Address != email || !email.Contains('.'))
                return BadRequest(new { success = false, message = "A valid email is required.", data = (object?)null, errors = new[] { "A valid email is required." } });
            if (!string.Equals(user.Email, email, StringComparison.OrdinalIgnoreCase) && await users.ExistsByEmailAsync(email))
                return Conflict(new { success = false, message = "That email is already in use.", data = (object?)null, errors = new[] { "That email is already in use." } });

            var preferred = request.PreferredName?.Trim();
            var location = request.WorkLocation?.Trim();
            var phone = request.WorkPhone?.Trim();
            if (preferred?.Length > 80 || location?.Length > 100 ||
                (preferred + location).Any(c => char.IsControl(c) || c is '<' or '>'))
                return BadRequest(new { message = "Enter a plain-text preferred name and work location." });
            if (!string.IsNullOrEmpty(phone) && (phone.Length > 30 || phone.Count(char.IsAsciiDigit) is < 7 or > 15 ||
                phone.Any(c => !char.IsAsciiDigit(c) && !" +()-.".Contains(c)) || phone.LastIndexOf('+') > 0))
                return BadRequest(new { message = "Enter a work phone with 7 to 15 digits and an optional country code." });

            if (preferred is not null) user.PreferredName = preferred.Length == 0 ? null : preferred;
            if (phone is not null) user.WorkPhone = phone.Length == 0 ? null : phone;
            if (location is not null) user.WorkLocation = location.Length == 0 ? null : location;
            user.FirstName = firstName;
            user.LastName = lastName;
            user.Email = email;
            user.UpdatedAt = DateTime.UtcNow;
            await users.UpdateAsync(user);
            return Ok(new { id = user.Id, firstName = user.FirstName, lastName = user.LastName, fullName = $"{user.FirstName} {user.LastName}".Trim(), email = user.Email,
                user.PreferredName, user.WorkPhone, user.WorkLocation });
        }

        private string GetRefreshToken() => Request.Cookies.TryGetValue(RefreshCookieName, out var token) ? token : string.Empty;

        private void SetRefreshCookie(string refreshToken, DateTime expiresAt) => Response.Cookies.Append(RefreshCookieName, refreshToken,
            new CookieOptions { HttpOnly = true, Secure = true, SameSite = SameSiteMode.Strict, Path = "/", Expires = new DateTimeOffset(expiresAt), IsEssential = true });
    }
}
