# Coffee TH — revisión técnica del 20 de diciembre de 2026

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Informe](https://img.shields.io/static/v1?label=Tipo&message=Informe&color=7c3aed)
<!-- coffee-th:badges:end -->

Nota documental del 21 de diciembre: el sistema se presenta ahora como Coffee TH. Este informe conserva la evidencia y los pendientes de la revisión del día 20; no representa una nueva ejecución de pruebas ni una aceptación operativa. Consulta el [estado vigente](PROJECT-STATUS.md) y la [compatibilidad de nombres internos](BRAND.md).

Revisión del 20 de diciembre de 2026. El destino acordado es un computador servidor y celulares/equipos del mismo Wi-Fi, sin dominio. Wompi y WhatsApp automático se habilitarán cuando sus credenciales estén disponibles.

## Cambios realizados

- Caja e informes distinguen pedidos pendientes de pagos cobrados. Conservan fecha de cobro y turno de cobro, sin modificar turnos cerrados. El POS confirma pedido y cobro en una transacción y verifica el efectivo recibido.
- Importes PostgreSQL `NUMERIC(14,2)`, cálculos exactos en servidor, recibos y transacciones con unicidad. Las migraciones no inventan cobros históricos.
- Protección de reintentos por clave de idempotencia, incluida su conservación en el navegador hasta confirmar la creación. Se rechazan productos no disponibles, líneas duplicadas y zonas de entrega no configuradas.
- Reservas con bloqueo por mesa, control de concurrencia, capacidad, calendario, horario y fechas futuras. Apertura y cierre de turnos serializados y restricción de un solo turno abierto.
- Checkout alojado de Wompi con total calculado en servidor; acceso por propietario, administrador o permiso limitado del pedido. Confirmación por proveedor, eventos atómicos y repetibles sin duplicar el cobro. Los fallos temporales devuelven error para reintento; los casos que requieren conciliación quedan registrados.
- Recuperación por correo cuando el proveedor está configurado. Los permisos de recuperación son de un solo uso y revocan sesiones. No se registran enlaces de recuperación en logs. Las cuentas con 2FA no se recuperan solo con una pregunta.
- Sesiones compatibles con HTTP de LAN y HTTPS. Comprobación del origen de cambios iniciados desde navegador. SSE con cabecera de autorización y revisión de sesión, sin tokens en URL.
- Salud del proceso separada de la disponibilidad de PostgreSQL, cierre ordenado, límites de tiempo y cabeceras también en archivos estáticos.
- Despliegue en releases separadas, respaldo previo, restauración transaccional, copia secundaria y sumas de verificación. Scripts para LAN privada, tareas de respaldo y monitor.
- CI corregida, pruebas actualizadas, herramientas y dependencias corregidas. La cobertura conserva los umbrales existentes.
- Contacto configurable desde servidor, páginas de privacidad/términos accesibles y documentación de instalación local.

## Verificación y alcance

Las migraciones y pruebas se ejecutan en PostgreSQL aislado en `127.0.0.1:55439`. La batería de navegador usa una segunda base ficticia y una compilación de producción en `127.0.0.1:3311`. No se aplicaron migraciones a la base operativa ni se instaló un servicio de Windows sobre ella.

Se comprobó crear un respaldo, copiarlo a una segunda ubicación, restaurarlo en otra base vacía y recuperar un registro de control. La auditoría de dependencias quedó sin vulnerabilidades reportadas tras las actualizaciones.

- Backend: 213 pruebas aprobadas; cobertura de sentencias 84,54 %, ramas 68,50 %, funciones 88,10 % y líneas 86,71 %. Supera los umbrales existentes.
- Cliente: 301 pruebas aprobadas; cobertura de sentencias 95,72 %, ramas 90,08 %, funciones 94,17 % y líneas 96,76 %. Supera los umbrales existentes, sin reducirlos.
- Navegador: 16 pruebas aprobadas sobre la compilación de producción, sin fallos ni reintentos inestables.
- Seguridad HTTP: 43 comprobaciones aprobadas en instancia aislada de desarrollo, como en CI. La batería crea sus propios usuarios y exige la marca de ensayo para evitar cambios sobre datos operativos.
- Compilación, lint sin advertencias, formato, sintaxis de scripts PowerShell y estructura YAML de CI verificados.
- HTTP de producción local: sesión con cookie HttpOnly compatible con LAN, documentación autenticada con 29 rutas, rechazo de orígenes ajenos y errores JSON con cabeceras de seguridad.
- Con PostgreSQL detenido, la disponibilidad devuelve HTTP 503 y la salud del proceso conserva HTTP 200. El clúster y la aplicación de ensayo se detuvieron al terminar.

Los resultados de esas baterías se generaron en los reportes locales ignorados por Git: `test-results/server.json`, `test-results/client.json` y `test-results/e2e.json`. El usuario solicitó eliminar `test-results/` y `playwright-report/` el 23 de diciembre; las cifras de este informe son históricas y sus archivos originales dejan de estar disponibles tras esa limpieza. Las próximas ejecuciones pueden regenerar las carpetas. Los informes de cobertura se generan dentro de cada subproyecto.

## Configuración que requiere datos reales

- El servidor quedó configurado para `http://192.168.1.5:3001`. Reserva esa IP en el router y aplica `setup-lan.ps1` en una terminal administrativa para permitir los dispositivos de la subred privada.
- La migración de la base operativa debe aplicarse con respaldo previo y revisión de cobros históricos y duplicados. El servicio permanente requiere NSSM y privilegios administrativos.
- NSSM no estaba disponible en `PATH` y no existía el servicio `HostalCofee` durante la revisión. La aplicación todavía no quedó instalada para arranque automático.
- Completa NIT, dirección, teléfono, correo y horarios reales del restaurante. No se inventaron esos datos.
- Wompi sigue desactivado: requiere credenciales de producción y una URL HTTPS pública para recibir eventos externos. WhatsApp automático y correo requieren sus propias credenciales.
- Configura la ubicación secundaria definitiva de respaldo y registra las tareas programadas en el servidor real.
- El responsable del negocio debe confirmar los datos y el contenido de sus documentos de privacidad y términos.

Consulta [la guía local](../deploy/LOCAL.md) para instalar y operar la versión preparada.
