using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace PosComida.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class MultiNegocio : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_usuarios_Nombre",
                table: "usuarios");

            migrationBuilder.DropIndex(
                name: "IX_roles_Nombre",
                table: "roles");

            migrationBuilder.DropIndex(
                name: "IX_mesas_Nombre",
                table: "mesas");

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "ventas",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "venta_pagos",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "venta_items",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "usuarios",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "roles",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "rol_permisos",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "receta_lineas",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "productos",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "producto_imagenes",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "pedidos",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "pedido_items",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "movimientos_insumo",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "mesas",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "mesa_solicitudes",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "mesa_sesiones",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "mesa_sesion_clientes",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "ingredientes",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "gastos",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "configuracion",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "compras",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "compra_items",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "NegocioId",
                table: "auditoria",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.CreateTable(
                name: "negocios",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Codigo = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    Activo = table.Column<bool>(type: "boolean", nullable: false),
                    Creado = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_negocios", x => x.Id);
                });

            // el negocio que ya existía (id 1) conserva todos sus datos: su código sale del nombre que tenía («Flama Smash» -> flama-smash)
            migrationBuilder.Sql("""
                INSERT INTO negocios ("Id", "Codigo", "Activo", "Creado")
                SELECT 1,
                       COALESCE(NULLIF(trim(both '-' from lower(regexp_replace(translate(COALESCE((SELECT "Negocio" FROM configuracion ORDER BY "Id" LIMIT 1), ''), 'áéíóúñÁÉÍÓÚÑ', 'aeiounaeioun'), '[^a-zA-Z0-9]+', '-', 'g'))), ''), 'principal'),
                       true, now();
                SELECT setval(pg_get_serial_sequence('negocios', 'Id'), 1);
                """);

            migrationBuilder.CreateIndex(
                name: "IX_ventas_NegocioId",
                table: "ventas",
                column: "NegocioId");

            migrationBuilder.CreateIndex(
                name: "IX_venta_pagos_NegocioId",
                table: "venta_pagos",
                column: "NegocioId");

            migrationBuilder.CreateIndex(
                name: "IX_venta_items_NegocioId",
                table: "venta_items",
                column: "NegocioId");

            migrationBuilder.CreateIndex(
                name: "IX_usuarios_NegocioId_Nombre",
                table: "usuarios",
                columns: new[] { "NegocioId", "Nombre" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_roles_NegocioId_Nombre",
                table: "roles",
                columns: new[] { "NegocioId", "Nombre" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_rol_permisos_NegocioId",
                table: "rol_permisos",
                column: "NegocioId");

            migrationBuilder.CreateIndex(
                name: "IX_receta_lineas_NegocioId",
                table: "receta_lineas",
                column: "NegocioId");

            migrationBuilder.CreateIndex(
                name: "IX_productos_NegocioId",
                table: "productos",
                column: "NegocioId");

            migrationBuilder.CreateIndex(
                name: "IX_producto_imagenes_NegocioId",
                table: "producto_imagenes",
                column: "NegocioId");

            migrationBuilder.CreateIndex(
                name: "IX_pedidos_NegocioId",
                table: "pedidos",
                column: "NegocioId");

            migrationBuilder.CreateIndex(
                name: "IX_pedido_items_NegocioId",
                table: "pedido_items",
                column: "NegocioId");

            migrationBuilder.CreateIndex(
                name: "IX_movimientos_insumo_NegocioId",
                table: "movimientos_insumo",
                column: "NegocioId");

            migrationBuilder.CreateIndex(
                name: "IX_mesas_NegocioId_Nombre",
                table: "mesas",
                columns: new[] { "NegocioId", "Nombre" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_mesa_solicitudes_NegocioId",
                table: "mesa_solicitudes",
                column: "NegocioId");

            migrationBuilder.CreateIndex(
                name: "IX_mesa_sesiones_NegocioId",
                table: "mesa_sesiones",
                column: "NegocioId");

            migrationBuilder.CreateIndex(
                name: "IX_mesa_sesion_clientes_NegocioId",
                table: "mesa_sesion_clientes",
                column: "NegocioId");

            migrationBuilder.CreateIndex(
                name: "IX_ingredientes_NegocioId",
                table: "ingredientes",
                column: "NegocioId");

            migrationBuilder.CreateIndex(
                name: "IX_gastos_NegocioId",
                table: "gastos",
                column: "NegocioId");

            migrationBuilder.CreateIndex(
                name: "IX_configuracion_NegocioId",
                table: "configuracion",
                column: "NegocioId");

            migrationBuilder.CreateIndex(
                name: "IX_compras_NegocioId",
                table: "compras",
                column: "NegocioId");

            migrationBuilder.CreateIndex(
                name: "IX_compra_items_NegocioId",
                table: "compra_items",
                column: "NegocioId");

            migrationBuilder.CreateIndex(
                name: "IX_auditoria_NegocioId",
                table: "auditoria",
                column: "NegocioId");

            migrationBuilder.CreateIndex(
                name: "IX_negocios_Codigo",
                table: "negocios",
                column: "Codigo",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_auditoria_negocios_NegocioId",
                table: "auditoria",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_compra_items_negocios_NegocioId",
                table: "compra_items",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_compras_negocios_NegocioId",
                table: "compras",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_configuracion_negocios_NegocioId",
                table: "configuracion",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_gastos_negocios_NegocioId",
                table: "gastos",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_ingredientes_negocios_NegocioId",
                table: "ingredientes",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_mesa_sesion_clientes_negocios_NegocioId",
                table: "mesa_sesion_clientes",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_mesa_sesiones_negocios_NegocioId",
                table: "mesa_sesiones",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_mesa_solicitudes_negocios_NegocioId",
                table: "mesa_solicitudes",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_mesas_negocios_NegocioId",
                table: "mesas",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_movimientos_insumo_negocios_NegocioId",
                table: "movimientos_insumo",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_pedido_items_negocios_NegocioId",
                table: "pedido_items",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_pedidos_negocios_NegocioId",
                table: "pedidos",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_producto_imagenes_negocios_NegocioId",
                table: "producto_imagenes",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_productos_negocios_NegocioId",
                table: "productos",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_receta_lineas_negocios_NegocioId",
                table: "receta_lineas",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_rol_permisos_negocios_NegocioId",
                table: "rol_permisos",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_roles_negocios_NegocioId",
                table: "roles",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_usuarios_negocios_NegocioId",
                table: "usuarios",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_venta_items_negocios_NegocioId",
                table: "venta_items",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_venta_pagos_negocios_NegocioId",
                table: "venta_pagos",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_ventas_negocios_NegocioId",
                table: "ventas",
                column: "NegocioId",
                principalTable: "negocios",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.Sql("ALTER TABLE ventas ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE venta_pagos ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE venta_items ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE usuarios ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE roles ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE rol_permisos ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE receta_lineas ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE productos ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE producto_imagenes ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE pedidos ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE pedido_items ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE movimientos_insumo ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE mesas ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE mesa_solicitudes ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE mesa_sesiones ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE mesa_sesion_clientes ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE ingredientes ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE gastos ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE configuracion ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE compras ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE compra_items ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
            migrationBuilder.Sql("ALTER TABLE auditoria ALTER COLUMN \"NegocioId\" DROP DEFAULT;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_auditoria_negocios_NegocioId",
                table: "auditoria");

            migrationBuilder.DropForeignKey(
                name: "FK_compra_items_negocios_NegocioId",
                table: "compra_items");

            migrationBuilder.DropForeignKey(
                name: "FK_compras_negocios_NegocioId",
                table: "compras");

            migrationBuilder.DropForeignKey(
                name: "FK_configuracion_negocios_NegocioId",
                table: "configuracion");

            migrationBuilder.DropForeignKey(
                name: "FK_gastos_negocios_NegocioId",
                table: "gastos");

            migrationBuilder.DropForeignKey(
                name: "FK_ingredientes_negocios_NegocioId",
                table: "ingredientes");

            migrationBuilder.DropForeignKey(
                name: "FK_mesa_sesion_clientes_negocios_NegocioId",
                table: "mesa_sesion_clientes");

            migrationBuilder.DropForeignKey(
                name: "FK_mesa_sesiones_negocios_NegocioId",
                table: "mesa_sesiones");

            migrationBuilder.DropForeignKey(
                name: "FK_mesa_solicitudes_negocios_NegocioId",
                table: "mesa_solicitudes");

            migrationBuilder.DropForeignKey(
                name: "FK_mesas_negocios_NegocioId",
                table: "mesas");

            migrationBuilder.DropForeignKey(
                name: "FK_movimientos_insumo_negocios_NegocioId",
                table: "movimientos_insumo");

            migrationBuilder.DropForeignKey(
                name: "FK_pedido_items_negocios_NegocioId",
                table: "pedido_items");

            migrationBuilder.DropForeignKey(
                name: "FK_pedidos_negocios_NegocioId",
                table: "pedidos");

            migrationBuilder.DropForeignKey(
                name: "FK_producto_imagenes_negocios_NegocioId",
                table: "producto_imagenes");

            migrationBuilder.DropForeignKey(
                name: "FK_productos_negocios_NegocioId",
                table: "productos");

            migrationBuilder.DropForeignKey(
                name: "FK_receta_lineas_negocios_NegocioId",
                table: "receta_lineas");

            migrationBuilder.DropForeignKey(
                name: "FK_rol_permisos_negocios_NegocioId",
                table: "rol_permisos");

            migrationBuilder.DropForeignKey(
                name: "FK_roles_negocios_NegocioId",
                table: "roles");

            migrationBuilder.DropForeignKey(
                name: "FK_usuarios_negocios_NegocioId",
                table: "usuarios");

            migrationBuilder.DropForeignKey(
                name: "FK_venta_items_negocios_NegocioId",
                table: "venta_items");

            migrationBuilder.DropForeignKey(
                name: "FK_venta_pagos_negocios_NegocioId",
                table: "venta_pagos");

            migrationBuilder.DropForeignKey(
                name: "FK_ventas_negocios_NegocioId",
                table: "ventas");

            migrationBuilder.DropTable(
                name: "negocios");

            migrationBuilder.DropIndex(
                name: "IX_ventas_NegocioId",
                table: "ventas");

            migrationBuilder.DropIndex(
                name: "IX_venta_pagos_NegocioId",
                table: "venta_pagos");

            migrationBuilder.DropIndex(
                name: "IX_venta_items_NegocioId",
                table: "venta_items");

            migrationBuilder.DropIndex(
                name: "IX_usuarios_NegocioId_Nombre",
                table: "usuarios");

            migrationBuilder.DropIndex(
                name: "IX_roles_NegocioId_Nombre",
                table: "roles");

            migrationBuilder.DropIndex(
                name: "IX_rol_permisos_NegocioId",
                table: "rol_permisos");

            migrationBuilder.DropIndex(
                name: "IX_receta_lineas_NegocioId",
                table: "receta_lineas");

            migrationBuilder.DropIndex(
                name: "IX_productos_NegocioId",
                table: "productos");

            migrationBuilder.DropIndex(
                name: "IX_producto_imagenes_NegocioId",
                table: "producto_imagenes");

            migrationBuilder.DropIndex(
                name: "IX_pedidos_NegocioId",
                table: "pedidos");

            migrationBuilder.DropIndex(
                name: "IX_pedido_items_NegocioId",
                table: "pedido_items");

            migrationBuilder.DropIndex(
                name: "IX_movimientos_insumo_NegocioId",
                table: "movimientos_insumo");

            migrationBuilder.DropIndex(
                name: "IX_mesas_NegocioId_Nombre",
                table: "mesas");

            migrationBuilder.DropIndex(
                name: "IX_mesa_solicitudes_NegocioId",
                table: "mesa_solicitudes");

            migrationBuilder.DropIndex(
                name: "IX_mesa_sesiones_NegocioId",
                table: "mesa_sesiones");

            migrationBuilder.DropIndex(
                name: "IX_mesa_sesion_clientes_NegocioId",
                table: "mesa_sesion_clientes");

            migrationBuilder.DropIndex(
                name: "IX_ingredientes_NegocioId",
                table: "ingredientes");

            migrationBuilder.DropIndex(
                name: "IX_gastos_NegocioId",
                table: "gastos");

            migrationBuilder.DropIndex(
                name: "IX_configuracion_NegocioId",
                table: "configuracion");

            migrationBuilder.DropIndex(
                name: "IX_compras_NegocioId",
                table: "compras");

            migrationBuilder.DropIndex(
                name: "IX_compra_items_NegocioId",
                table: "compra_items");

            migrationBuilder.DropIndex(
                name: "IX_auditoria_NegocioId",
                table: "auditoria");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "ventas");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "venta_pagos");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "venta_items");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "usuarios");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "roles");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "rol_permisos");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "receta_lineas");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "productos");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "producto_imagenes");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "pedidos");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "pedido_items");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "movimientos_insumo");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "mesas");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "mesa_solicitudes");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "mesa_sesiones");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "mesa_sesion_clientes");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "ingredientes");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "gastos");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "configuracion");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "compras");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "compra_items");

            migrationBuilder.DropColumn(
                name: "NegocioId",
                table: "auditoria");

            migrationBuilder.CreateIndex(
                name: "IX_usuarios_Nombre",
                table: "usuarios",
                column: "Nombre",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_roles_Nombre",
                table: "roles",
                column: "Nombre",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_mesas_Nombre",
                table: "mesas",
                column: "Nombre",
                unique: true);
        }
    }
}
