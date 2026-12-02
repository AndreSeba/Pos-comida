using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PosComida.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class UsuariosConClave : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "BloqueadoHasta",
                table: "usuarios",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "DebeCambiarClave",
                table: "usuarios",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<int>(
                name: "FallosIngreso",
                table: "usuarios",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "NombreUsuario",
                table: "usuarios",
                type: "character varying(40)",
                maxLength: 40,
                nullable: false,
                defaultValue: "");

            // los usuarios que ya existían reciben un usuario de entrada: nombre.codigo-del-negocio (se puede cambiar después)
            migrationBuilder.Sql("""
                UPDATE usuarios u
                SET "NombreUsuario" = left(COALESCE(NULLIF(trim(both '-' from lower(regexp_replace(translate(u."Nombre", 'áéíóúñÁÉÍÓÚÑ', 'aeiounaeioun'), '[^a-zA-Z0-9]+', '-', 'g'))), ''), 'usuario'), 20)
                                      || '.' || left(n."Codigo", 19)
                FROM negocios n WHERE n."Id" = u."NegocioId";
                UPDATE usuarios u SET "NombreUsuario" = left(u."NombreUsuario", 34) || '.' || u."Id"
                WHERE u."Id" IN (SELECT "Id" FROM (SELECT "Id", row_number() OVER (PARTITION BY "NombreUsuario" ORDER BY "Id") AS r FROM usuarios) d WHERE d.r > 1);
                """);

            migrationBuilder.CreateIndex(
                name: "IX_usuarios_NombreUsuario",
                table: "usuarios",
                column: "NombreUsuario",
                unique: true);

            migrationBuilder.Sql("ALTER TABLE usuarios ALTER COLUMN \"DebeCambiarClave\" DROP DEFAULT;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_usuarios_NombreUsuario",
                table: "usuarios");

            migrationBuilder.DropColumn(
                name: "BloqueadoHasta",
                table: "usuarios");

            migrationBuilder.DropColumn(
                name: "DebeCambiarClave",
                table: "usuarios");

            migrationBuilder.DropColumn(
                name: "FallosIngreso",
                table: "usuarios");

            migrationBuilder.DropColumn(
                name: "NombreUsuario",
                table: "usuarios");
        }
    }
}
