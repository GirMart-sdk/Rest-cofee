# Coffee TH — actualización de base de datos

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Informe](https://img.shields.io/static/v1?label=Tipo&message=Informe&color=7c3aed)
<!-- coffee-th:badges:end -->

Fecha: 21 de diciembre de 2026.

## Resultado

PostgreSQL **18.4** está operativo en la instalación local. Se conservó esta versión del motor; no se realizó una actualización mayor ni se modificó la contraseña de `postgres`.

La aplicación utiliza ahora una credencial propia, validada mediante conexión SQL. La configuración privada se guarda en `.env` y no debe publicarse.

## Respaldos y migración

- La sesión autenticada del responsable creó un respaldo anterior al cambio de usuario y comprobó su catálogo con `pg_restore --list`.
- Se creó otro respaldo con suma SHA-256 mediante `deploy/backup-db.ps1` en `backups/before-migration-20261221/`, antes de aplicar la migración.
- Se revisaron duplicados de recibos y pagos, cantidad de turnos abiertos y compatibilidad de importes con `DECIMAL(14,2)`: sin conflictos que impidieran migrar.
- Se aplicó `20261219000000_production_integrity` mediante `prisma migrate deploy`.
- El historial quedó con **8 migraciones aplicadas** y ninguna fallida pendiente. Se conserva un registro histórico marcado como revertido.

El catálogo y la suma del archivo no sustituyen una prueba completa de restauración. Esta intervención no restauró una copia sobre la base operativa.

## Comprobaciones

- Los conteos de usuarios, pedidos, líneas, productos, turnos y reservas se conservaron.
- Se conservó el único turno abierto; no se cerró ni se conciliaron cobros históricos automáticamente.
- Se verificaron `PaymentEvent`, `PaymentAttempt` y `PasswordReset`.
- `prisma migrate diff` entre PostgreSQL y el esquema del proyecto: **sin diferencias**.
- Cliente Prisma regenerado, versión 5.22.0.
- `npm run doctor`: conexión y tablas principales correctas.
- Compilación de servidor y cliente aprobada.
- Arranque con `npm start` comprobado: limpieza de tokens correcta y HTTP 200 en `/api/live`, `/api/health`, `/api/menu` y la portada, cuyo título es Coffee TH.
- La ejecución temporal de verificación se detuvo para dejar el puerto disponible al inicio habitual del usuario.

Los respaldos, conteos de control y configuración privada quedan fuera de Git. Los archivos temporales con la credencial de preparación se eliminan tras validarla; la credencial operativa permanece en `.env`.

## Operación

El arranque habitual es `npm start` desde la raíz. La jornada completa, los respaldos programados, el servicio permanente y las integraciones externas conservan sus tareas en el [estado del proyecto](PROJECT-STATUS.md).

El servicio `postgresql-D` quedó activo pero con inicio **Manual**. El intento de cambiarlo a automático fue rechazado por Windows con «Acceso denegado». Para completar ese ajuste, ejecutar en PowerShell como administrador: `Set-Service -Name postgresql-D -StartupType Automatic`.
