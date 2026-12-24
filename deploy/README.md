# Despliegue local en Windows

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Operación](https://img.shields.io/static/v1?label=Tipo&message=Operaci%C3%B3n&color=0369a1)
<!-- coffee-th:badges:end -->

Coffee TH · Revisión documental: 21 de diciembre de 2026. Los nombres técnicos históricos se conservan por [compatibilidad](../docs/BRAND.md). Consulta el [estado del proyecto](../docs/PROJECT-STATUS.md) antes de operar o presentar el sistema.

La aplicación funciona en el computador principal y en los celulares del mismo Wi-Fi. **No requiere dominio ni Caddy.** La guía principal está en [LOCAL.md](LOCAL.md).

## Servicio permanente

Requiere Node.js 22.13 o superior, PostgreSQL, `pg_dump`, `pg_restore`, NSSM y PowerShell como administrador.

```powershell
./deploy/setup-lan.ps1 -ServerIp 192.168.1.5
./deploy/deploy.ps1 -NssmPath C:/Tools/nssm.exe
./deploy/setup-backup-task.ps1
./deploy/setup-monitor-task.ps1
```

El despliegue copia el código a una release separada, instala dependencias, genera Prisma y compila antes de detener el servicio anterior. Luego crea respaldo, detiene el servicio, aplica migraciones, actualiza su ruta y verifica la API y PostgreSQL. No carga datos de demostración. Conserva la release anterior y restablece su ruta si el nuevo arranque falla.

Las migraciones no se revierten automáticamente. Si fallan por datos duplicados o turnos abiertos, revisa esos registros. No se descartan ventas nuevas para restaurar un respaldo anterior.

El archivo principal es `hostal-cofre/server/.env`. Cada release usa una copia restringida de ese archivo; después de cambiar credenciales o configuración LAN, despliega otra release. Una cuenta de servicio personalizada necesita permiso de lectura sobre su `.env`.

## Acceso por Wi-Fi

Abre `http://192.168.1.5:3001`. Reserva la IP del servidor en el router y marca la red de Windows como privada. El Wi-Fi debe permitir comunicación entre dispositivos. `setup-lan.ps1` abre únicamente el puerto de la aplicación para la subred local; no expone PostgreSQL ni configura el router.

## Salud y registros

- `/api/live`: proceso activo.
- `/api/health`: comprueba también PostgreSQL; responde 503 si no está disponible.
- `logs/server-out.log` y `logs/server-err.log`: registros del servicio con rotación.
- `logs/monitor.log`: caídas y reinicios. No reinicia Node por una caída de PostgreSQL.
- `logs/backup.log`: respaldos y restauraciones.

## Respaldos

```powershell
./deploy/backup-db.ps1
./deploy/backup-db.ps1 -RetentionCount 30 -MirrorDirectory E:/RespaldosHostal
./deploy/restore-db.ps1 -BackupFile ./backups/ARCHIVO.dump
```

El respaldo custom se valida con `pg_restore --list`, incluye una suma `.sha256` y admite una segunda ubicación mediante `BACKUP_MIRROR_DIR`. La cuenta de la tarea necesita acceso a esa ubicación.

Prueba primero una restauración en una base vacía de ensayo. El script comprueba el archivo, muestra el destino y pide escribir `RESTAURAR`; restaura en una sola transacción y se detiene ante errores.

## Datos iniciales e integraciones

En una instalación nueva, configura `ADMIN_EMAIL` y una `ADMIN_PASSWORD` real de al menos 12 caracteres. Con `NODE_ENV=production`, `npm run db:seed` en el servidor crea únicamente el administrador si no existe. Carga el menú, las mesas y los precios reales desde el panel.

Wompi y WhatsApp automático siguen desactivados hasta tener credenciales completas. Wompi necesita además una URL HTTPS pública para recibir sus eventos, aunque la aplicación continúe en LAN. Consulta [LOCAL.md](LOCAL.md).

El `Caddyfile` existente es una alternativa para un futuro acceso público; no es necesario para el uso local solicitado.
