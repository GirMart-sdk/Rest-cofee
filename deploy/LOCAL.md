# Uso local en el restaurante

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Operación](https://img.shields.io/static/v1?label=Tipo&message=Operaci%C3%B3n&color=0369a1)
<!-- coffee-th:badges:end -->

Coffee TH · Revisión documental: 21 de diciembre de 2026. Los nombres técnicos históricos se conservan por [compatibilidad](../docs/BRAND.md). Consulta el [estado del proyecto](../docs/PROJECT-STATUS.md) antes de operar o presentar el sistema.

No se necesita dominio ni Caddy. El computador principal ejecuta Node.js y PostgreSQL; los teléfonos y demás equipos abren la aplicación desde el mismo Wi-Fi.

La IP detectada en esta revisión es `192.168.1.5`. Si cambia, vuelve a configurar la LAN y genera los QR nuevamente. Reserva esa dirección en el router. No uses la red de invitados con aislamiento entre dispositivos.

## Preparar una instalación

1. Instala Node.js 22 o superior y PostgreSQL. PostgreSQL debe escuchar solo en el servidor, sin abrir el puerto 5432 a los celulares.
2. Configura `hostal-cofre/server/.env`: conexión a PostgreSQL y secreto de sesión real. Para uso LAN: `NODE_ENV=production`, `APP_MODE=local`, `HOST=0.0.0.0`, `PORT=3001`, `CORS_ORIGIN=http://192.168.1.5:3001`.
3. Instala dependencias en `hostal-cofre/server` y `hostal-cofre/client` con `npm ci`. Ejecuta `npm run db:generate` en el servidor y `npm run build` desde la raíz.
4. Antes de migrar una base existente, crea un respaldo y revisa sus datos. La migración se detiene si hay recibos o transacciones duplicadas o más de un turno abierto. No borra esos datos ni decide cuál es correcto.
5. En `hostal-cofre/server`, ejecuta `npm run db:deploy`. En una instalación nueva, `npm run db:seed` crea únicamente el administrador cuando `NODE_ENV=production`; requiere `ADMIN_EMAIL` y una contraseña real de al menos 12 caracteres. El menú real se carga desde Administración. No se crean clientes ni precios de demostración en producción.
6. En PowerShell como administrador, configura el acceso local: `./deploy/setup-lan.ps1 -ServerIp 192.168.1.5`. Solo abre el puerto de la aplicación en redes privadas y para la subred local.
7. Ejecuta `npm run prod:check`. Los campos de contacto pendientes se informan y se ocultan en la web; no se inventan datos del negocio.
8. Arranca con `./deploy/start-local.ps1`. Abre `http://192.168.1.5:3001` en el computador y el celular. Comprueba login, recarga de sesión, menú, reserva y pedido por QR.

## Servicio de Windows

### Arranque cotidiano y diagnóstico

Desde la raíz puedes usar `npm start`, `./start.ps1` o `iniciar.bat`. El arranque comprueba configuración, archivos compilados, conexión PostgreSQL y presencia de las tablas principales; no sustituye la aceptación funcional ni verifica todas las migraciones. `npm run doctor` ejecuta solo el diagnóstico de conexión y tablas. `./start.ps1 -Build` compila antes de iniciar; `./start.ps1 -Check` ejecuta el diagnóstico.

Si la conexión falla, consulta `Get-Service *postgres*`. En la revisión del 21 de diciembre, `postgresql-D` estaba detenido y su configuración apuntaba al puerto 5432 utilizado por la aplicación. Iniciarlo requiere una terminal con permisos de administrador: `Start-Service -Name postgresql-D`. No inicies otro clúster por tener un nombre parecido ni crees una base nueva para ocultar el error. Revisa el servicio que corresponda al destino configurado.

Que la consola permanezca ocupada es normal: el proceso sigue atendiendo solicitudes. Abre la dirección mostrada por el lanzador y usa Ctrl+C cuando quieras detenerlo.

Si `npm run doctor` informa credenciales rechazadas, ejecuta `npm run db:configure` desde la raíz. El asistente muestra host, puerto, usuario y base actuales; Enter conserva cada valor. Introduce la contraseña del usuario PostgreSQL con entrada oculta. Primero prueba una consulta de lectura y solo guarda `DATABASE_URL` en `.env` si la conexión es aceptada. No cambia la contraseña de PostgreSQL ni crea tablas o bases. No utiliza la contraseña del administrador de Coffee TH. Después ejecuta `npm run doctor` y `npm start`.

### Instalación permanente

`deploy.ps1` requiere NSSM y privilegios de administrador. Compila una carpeta separada en `releases`, hace respaldo, detiene el servicio, aplica migraciones y cambia la ruta del servicio. Conserva la versión anterior. Un error de arranque restablece la ruta anterior; no revierte datos automáticamente. No elimina releases ni copias de respaldo sin intervención.

Para mantenimiento, conserva `hostal-cofre/server/.env` en la raíz como configuración principal. Después de cambiarlo, despliega una nueva release: los servicios usan una copia restringida del archivo dentro de su release. El usuario del servicio necesita permiso de lectura sobre ese archivo.

Registra `setup-backup-task.ps1` y `setup-monitor-task.ps1` como administrador. El monitor diferencia proceso detenido de PostgreSQL caído. Los respaldos diarios guardan una suma de verificación y pueden copiarse a otro disco o recurso compartido mediante `BACKUP_MIRROR_DIR`. La cuenta de la tarea necesita acceso a esa ubicación.

## Caja y datos históricos

Un pedido nuevo queda pendiente de pago. En POS, el cobro confirmado se guarda junto con el pedido en una transacción; el efectivo debe cubrir el total. Los pedidos de mesa se cobran desde Pedidos. Wompi solo confirma pagos desde el proveedor.

Los informes usan el momento de cobro y el día de Colombia. El turno de venta y el turno de cobro se conservan por separado. Un pago recibido sin turno abierto queda en el reporte diario y debe conciliarse; no altera un turno cerrado. Los pagos ya confirmados no pueden sobrescribirse y las cancelaciones de pedidos pagados requieren revisión de devolución.

La migración no convierte pedidos históricos pendientes en ventas cobradas. Revisa los cobros históricos con el responsable de caja antes de comparar reportes antiguos.

## Integraciones opcionales

- Wompi queda desactivado con `WOMPI_ENABLED=false`. Para habilitar dinero real se requieren modo producción, llave pública correspondiente, secreto de integridad, secreto de eventos y `WOMPI_WEBHOOK_URL` HTTPS accesible desde Internet. Un servidor de Wompi no puede llamar a una IP privada. Antes de activar, configura y prueba ese acceso externo; la aplicación puede seguir siendo local. El checkout y los webhooks siguen la [documentación oficial](https://docs.wompi.co/docs/colombia/widget-checkout-web/).
- WhatsApp automático requiere token, identificador del teléfono y `WHATSAPP_API_VERSION` soportada. Sin esas credenciales, el pedido se registra igual y el usuario puede enviar manualmente un mensaje. Abrir WhatsApp no demuestra que el mensaje se haya enviado.
- La recuperación por correo usa `RESEND_API_KEY` y `MAIL_FROM` con remitente verificado. Sin configurarlos, el endpoint lo informa; existe recuperación por administrador y pregunta previamente configurada. Los enlaces se consumen una sola vez. Las cuentas con 2FA no se recuperan únicamente mediante pregunta.
- Completa nombre, NIT, dirección, teléfono, horarios y correo reales del restaurante. Los textos de privacidad y términos existentes son accesibles desde el pie de página; el responsable del negocio debe confirmar sus datos y su contenido antes de distribuirlos a clientes.

## Prueba de recuperación

Restaura un respaldo primero en una base vacía de ensayo. `restore-db.ps1` comprueba el archivo y su suma de verificación cuando existe; aplica la restauración como una sola transacción. Para la base operativa exige confirmación explícita. Nunca restaures automáticamente un respaldo anterior después de haber recibido nuevas ventas.

Desde el equipo con PostgreSQL local en el puerto 5432, `npm run backup:verify` crea un respaldo nuevo y verifica su restauración en un clúster nuevo, exclusivo de ensayo, en `127.0.0.1:55441`. Requiere el puerto libre y las herramientas PostgreSQL en `D:/PostgreSQL/bin` (o la ruta indicada por `COFFEE_PG_BIN`). Lee la base operativa en una transacción de solo lectura y compara los conteos de todas las tablas públicas contra el mismo snapshot que utilizó el respaldo. Ejecuta el procedimiento real `restore-db.ps1` sobre la base vacía de ensayo y detiene el clúster al finalizar.

La evidencia, el respaldo y los datos restaurados quedan en `.local/restore-check/<fecha>/`, con acceso restringido en Windows al usuario que ejecutó la prueba, SYSTEM y administradores. Contienen datos reales: no sirven para capturas ni demostraciones públicas. El archivo `result.json` registra el resultado y si el clúster quedó detenido. Este ensayo no configura una segunda copia ni las tareas programadas.
