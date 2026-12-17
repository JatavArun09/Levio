namespace Levio.Modules.Identity.Contracts;

public sealed record EmployeeDirectoryEntry(long Id, string EmployeeCode, string FullName,
    string Email, string DepartmentName, bool IsActive, long? DepartmentManagerId = null, bool CanApprove = false);

public sealed record EmployeeInfo(long Id, bool IsActive, long DepartmentId, long? DepartmentManagerId, long OrganizationId, string FullName = "", bool CanApprove = false);

public interface IEmployeeDirectory
{
    Task<EmployeeInfo?> GetAsync(long userId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<EmployeeDirectoryEntry>> GetDirectoryAsync(long organizationId, CancellationToken cancellationToken = default);
}
