using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Levio.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class FixMultiTenantUniqueIndexes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_LeaveTypes_Code",
                table: "LeaveTypes");

            migrationBuilder.DropIndex(
                name: "IX_Holidays_Date",
                table: "Holidays");

            migrationBuilder.UpdateData(
                table: "LeaveBalances",
                keyColumn: "Id",
                keyValue: 9L,
                column: "RemainingDays",
                value: 11m);

            migrationBuilder.UpdateData(
                table: "LeaveBalances",
                keyColumn: "Id",
                keyValue: 14L,
                columns: new[] { "RemainingDays", "UsedDays" },
                values: new object[] { 11m, 1m });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                table: "LeaveBalances",
                keyColumn: "Id",
                keyValue: 9L,
                column: "RemainingDays",
                value: 12m);

            migrationBuilder.UpdateData(
                table: "LeaveBalances",
                keyColumn: "Id",
                keyValue: 14L,
                columns: new[] { "RemainingDays", "UsedDays" },
                values: new object[] { 12m, 0m });

            migrationBuilder.CreateIndex(
                name: "IX_LeaveTypes_Code",
                table: "LeaveTypes",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Holidays_Date",
                table: "Holidays",
                column: "Date",
                unique: true);
        }
    }
}
