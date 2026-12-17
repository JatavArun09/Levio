using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Levio.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class ConfigurableLeavePolicies : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_LeaveTypes_Code_OrganizationId",
                table: "LeaveTypes");

            migrationBuilder.DropIndex(
                name: "IX_ApprovalRules_OrganizationId_LeaveTypeId_ApproverLevel",
                table: "ApprovalRules");

            migrationBuilder.RenameColumn(
                name: "ISActive",
                table: "Users",
                newName: "IsActive");

            migrationBuilder.AlterColumn<string>(
                name: "Code",
                table: "LeaveTypes",
                type: "nvarchar(16)",
                maxLength: 16,
                nullable: false,
                oldClrType: typeof(int),
                oldType: "int");

            migrationBuilder.AddColumn<bool>(
                name: "AllowHalfDay",
                table: "LeaveTypes",
                type: "bit",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "CountCalendarDays",
                table: "LeaveTypes",
                type: "bit",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "MaxDaysPerRequest",
                table: "LeaveTypes",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "NoticeDays",
                table: "LeaveTypes",
                type: "int",
                nullable: true);

            // Map every organization's codes, including archived rows and non-seed IDs.
            migrationBuilder.Sql("""
                UPDATE [LeaveTypes] SET [Code] = CASE [Code]
                    WHEN N'1' THEN N'CL' WHEN N'2' THEN N'SL'
                    WHEN N'3' THEN N'EL' WHEN N'4' THEN N'WFH' ELSE [Code] END;
                """);

            migrationBuilder.CreateIndex(
                name: "IX_LeaveTypes_Code_OrganizationId",
                table: "LeaveTypes",
                columns: new[] { "Code", "OrganizationId" },
                unique: true,
                filter: "[IsDeleted] = 0");

            migrationBuilder.CreateIndex(
                name: "IX_LeaveRequests_OrganizationId_Status_CreatedAt_Id",
                table: "LeaveRequests",
                columns: new[] { "OrganizationId", "Status", "CreatedAt", "Id" },
                filter: "[IsDeleted] = 0");

            migrationBuilder.CreateIndex(
                name: "IX_LeaveRequests_OrganizationId_UserId_CreatedAt_Id",
                table: "LeaveRequests",
                columns: new[] { "OrganizationId", "UserId", "CreatedAt", "Id" },
                filter: "[IsDeleted] = 0");

            migrationBuilder.CreateIndex(
                name: "IX_ApprovalRules_OrganizationId_LeaveTypeId_ApproverLevel",
                table: "ApprovalRules",
                columns: new[] { "OrganizationId", "LeaveTypeId", "ApproverLevel" },
                unique: true,
                filter: "[IsDeleted] = 0");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_LeaveTypes_Code_OrganizationId",
                table: "LeaveTypes");

            migrationBuilder.DropIndex(
                name: "IX_LeaveRequests_OrganizationId_Status_CreatedAt_Id",
                table: "LeaveRequests");

            migrationBuilder.DropIndex(
                name: "IX_LeaveRequests_OrganizationId_UserId_CreatedAt_Id",
                table: "LeaveRequests");

            migrationBuilder.DropIndex(
                name: "IX_ApprovalRules_OrganizationId_LeaveTypeId_ApproverLevel",
                table: "ApprovalRules");

            migrationBuilder.DropColumn(
                name: "AllowHalfDay",
                table: "LeaveTypes");

            migrationBuilder.DropColumn(
                name: "CountCalendarDays",
                table: "LeaveTypes");

            migrationBuilder.DropColumn(
                name: "MaxDaysPerRequest",
                table: "LeaveTypes");

            migrationBuilder.DropColumn(
                name: "NoticeDays",
                table: "LeaveTypes");

            migrationBuilder.RenameColumn(
                name: "IsActive",
                table: "Users",
                newName: "ISActive");

            migrationBuilder.Sql("""
                IF EXISTS (SELECT 1 FROM [LeaveTypes] WHERE [Code] NOT IN (N'CL', N'SL', N'EL', N'WFH'))
                    THROW 50001, 'Custom leave types cannot be represented by the previous schema.', 1;
                UPDATE [LeaveTypes] SET [Code] = CASE [Code]
                    WHEN N'CL' THEN N'1' WHEN N'SL' THEN N'2'
                    WHEN N'EL' THEN N'3' WHEN N'WFH' THEN N'4' END;
                """);

            migrationBuilder.AlterColumn<int>(
                name: "Code",
                table: "LeaveTypes",
                type: "int",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(16)",
                oldMaxLength: 16);

            migrationBuilder.CreateIndex(
                name: "IX_LeaveTypes_Code_OrganizationId",
                table: "LeaveTypes",
                columns: new[] { "Code", "OrganizationId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ApprovalRules_OrganizationId_LeaveTypeId_ApproverLevel",
                table: "ApprovalRules",
                columns: new[] { "OrganizationId", "LeaveTypeId", "ApproverLevel" },
                unique: true);
        }
    }
}
