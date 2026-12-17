using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Levio.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class EnableHrAdminLoginSeed : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                table: "Users",
                keyColumn: "Id",
                keyValue: 1L,
                columns: new[] { "Email", "EmployeeCode", "FirstName", "ISActive", "LastName", "PasswordHash" },
                values: new object[] { "user.hr@levio.com", "HR002", "Arun", true, "Jatav", "AQAAAAIAAYagAAAAEFt/U18j9dk2PfKI/Yia2XsjfTh4+88gD5yIdCdJvizjysq8AN+7rHsv/XN+uXQciQ==" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                table: "Users",
                keyColumn: "Id",
                keyValue: 1L,
                columns: new[] { "Email", "EmployeeCode", "FirstName", "ISActive", "LastName", "PasswordHash" },
                values: new object[] { "admin@levio.com", "EMP001", "System", false, "Admin", "AQAAAAIAAYagAAAAEJ1EaeE3EgsZvxXpcO8j45nWHbhcZ9FWWcsB/NNqDvSj48zvRYl/60BVWFWrD4KrKA==" });
        }
    }
}
