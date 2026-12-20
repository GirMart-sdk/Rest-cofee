# Uso local en el restaurante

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
