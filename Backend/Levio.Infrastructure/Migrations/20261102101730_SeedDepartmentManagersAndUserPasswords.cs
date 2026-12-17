using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace Levio.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class SeedDepartmentManagersAndUserPasswords : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                table: "Departments",
                keyColumn: "Id",
                keyValue: 2L,
                column: "ManagerId",
                value: 6L);

            migrationBuilder.UpdateData(
                table: "Departments",
                keyColumn: "Id",
                keyValue: 3L,
                column: "ManagerId",
                value: 6L);

            migrationBuilder.UpdateData(
                table: "Departments",
                keyColumn: "Id",
                keyValue: 4L,
                column: "ManagerId",
                value: 6L);

            migrationBuilder.UpdateData(
                table: "Users",
                keyColumn: "Id",
                keyValue: 3L,
                column: "PasswordHash",
                value: "AQAAAAIAAYagAAAAEKgQz5KV+qyBcKbPNSyYW/oJB1PHz9xjeesNBDyKRdCtoBfqyYnAQWh7rdw53757hQ==");

            migrationBuilder.UpdateData(
                table: "Users",
                keyColumn: "Id",
                keyValue: 4L,
                column: "PasswordHash",
                value: "AQAAAAIAAYagAAAAEHih3coGoRmful3MJaMRsNAxP3s5r4IcOq+PXt63w7PoV1X1BtLCNZzpocDVLK/7uQ==");

            migrationBuilder.UpdateData(
                table: "Users",
                keyColumn: "Id",
                keyValue: 5L,
                column: "PasswordHash",
                value: "AQAAAAIAAYagAAAAEEI00vQgTM8K1IJYA/7THtz1oZkDa9idPZ22Gc+AKywqWJWOnbEOAAL0u8UasNsRKA==");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                table: "Departments",
                keyColumn: "Id",
                keyValue: 2L,
                column: "ManagerId",
                value: null);

            migrationBuilder.UpdateData(
                table: "Departments",
                keyColumn: "Id",
                keyValue: 3L,
                column: "ManagerId",
                value: null);

            migrationBuilder.UpdateData(
                table: "Departments",
                keyColumn: "Id",
                keyValue: 4L,
                column: "ManagerId",
                value: null);
        }
    }
}
