using System;
using System.Collections.Generic;
using System.Text;

namespace Levio.Modules.Identity.Application.DTOs.Auth
{
public class UserInfoDto
{
    public long Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string? PreferredName { get; set; }
    public string Email { get; set; } = string.Empty;
    public string EmployeeCode { get; set; } = string.Empty;
    public List<string> Roles { get; set; } = new();
}

public sealed record UpdateProfileRequest(string FirstName, string LastName, string Email,
    string? PreferredName = null, string? WorkPhone = null, string? WorkLocation = null);
}
