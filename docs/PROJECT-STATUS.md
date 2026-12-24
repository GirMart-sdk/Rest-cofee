# Coffee TH — estado y próximos pasos

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Documentación](https://img.shields.io/static/v1?label=Tipo&message=Documentaci%C3%B3n&color=2563eb)
<!-- coffee-th:badges:end -->

## Piloto de voz en desarrollo

Se implementó un asistente de consultas, pedidos y reservas en `/admin/asistente`, habilitado únicamente mediante `npm run dev:voice`. Utiliza `127.0.0.1:3312`, una sesión propia y un clúster de pruebas en 55440 con información ficticia. Los borradores requieren confirmación y no procesan cobros. La interpretación inicial utiliza comandos locales; OpenAI es un proveedor opcional que requiere configuración explícita. Consulta la [guía de prueba](VOICE-PILOT.md).

Actualización documental: 23 de diciembre de 2026 (hora de Colombia).

## Privacidad y páginas legales — 23 de diciembre

El usuario confirmó que este es el equipo de desarrollo. Se renovaron `/privacidad`, `/terminos` y los enlaces legales del pie de página, se documentó el tratamiento real y se eliminaron la carga externa de fuentes y el generador externo del QR de 2FA. Compilación, lint y **48 pruebas seleccionadas** aprobaron. La revisión en Edge de ambas páginas, en escritorio y móvil, utilizó respuestas API ficticias y no registró solicitudes externas ni errores JavaScript. Consulta el [informe de privacidad](PRIVACY-REVIEW-20261223.md) para evidencia y pendientes. La identidad del responsable, el contacto, conservación, autorizaciones y validación jurídica del negocio siguen pendientes; no se acredita cumplimiento global ni despliegue en el restaurante.

La ampliación posterior de términos cubre uso local y por Internet, añade versión y descarga de los documentos y enlaces previos en cuenta, pedidos y reservas. Aprobaron **81 pruebas seleccionadas en siete archivos**, compilación y lint. Edge comprobó también la descarga fiel de los términos en escritorio y móvil. Los enlaces y la copia descargable no sustituyen un registro de aceptación o autorización.

Por solicitud posterior, las páginas legales quedaron sin aviso de preparación ni índice lateral, con contenido en una columna. El encabezado aplica `padding-top: 4rem` y `padding-bottom: 1rem` desde 768px. Los documentos pasan a `2026-12-23.2`. El usuario dejó la identificación y condiciones concretas del negocio para la negociación con el cliente final; no se inventaron valores ni se marcaron esos pendientes como resueltos.

## Limpieza y nombre de carpeta — 23 de diciembre

Por solicitud del usuario, se cambió el fondo de la utilidad `bg-gray-900` a negro (`rgb(0 0 0)`) desde la configuración de Tailwind, sin cambiar el resto de utilidades del color gris. La compilación del cliente y la prueba existente de estilos aprobaron; la regla compilada confirma el negro.

Se revisaron y eliminaron `playwright-report/` y `test-results/`: contenían salidas generadas, configuraciones y copias de ensayo y un clúster de pruebas detenido en 55439. No había archivos versionados dentro de esas carpetas. Se conserva la configuración de Playwright y CI para que las pruebas puedan volver a producir sus reportes. La limpieza elimina las evidencias originales citadas por la revisión histórica del 20 de diciembre, no los resúmenes documentales.

El nombre solicitado para la carpeta principal es `Coffie_TH`. Se sustituyeron ejemplos de ruta absoluta por rutas relativas y se comprobó que no hay servicios ni tareas programadas vinculados a la ruta antigua. Windows bloqueó el cambio físico porque otro proceso mantiene abierta la carpeta. La aplicación se reinició en su ubicación original y aprobaron `/api/health` y `npm run doctor`. El cierre del editor y las terminales que usen la carpeta y la ejecución externa de `deploy/rename-project.ps1` quedan pendientes. Hay una copia preparada en `%TEMP%/CoffeeTH-Rename-Project.ps1`; la sintaxis y su modo `-WhatIf` se comprobaron sin mover archivos. La marca del producto, la base de datos y el remoto Git se conservan.

### Revisión funcional del piloto y del sistema

La revisión posterior del mismo día aprobó las **247 pruebas del servidor**, las **330 pruebas del cliente en 37 archivos** y las **16 pruebas E2E en Edge**. Las E2E utilizaron una base nueva de ensayo dentro del clúster aislado 55440. Se verificaron pedidos QR, reservas persistidas, restauración de sesión y una venta POS con cierre de caja sin diferencia. La batería del cliente pasó con `--pool=threads --maxWorkers=1`; esta ejecución no midió nuevamente cobertura.

El recorrido adicional `npm run pilot:test:ui` comprobó trece pantallas públicas y administrativas, consultas, borradores e invalidación al editar. Con audio sintético comprobó captura `MediaRecorder`, transcripción local con Whisper y resumen del pedido por $9.000. Las capturas de escritorio y móvil y el reporte están en `.local/voice-pilot/ui-review/`. No aparecieron errores JavaScript ni respuestas API 5xx en ese recorrido. La comprobación HTTP de confirmación, duplicados y reservas y la regresión de estilos también aprobaron. No se utilizaron pagos externos ni el micrófono físico del usuario.

## Alcance actual

Menú, pedidos por QR, reservas, POS, caja, turnos, reportes, pagos, auditoría y administración. El destino previsto es la red local del restaurante.

El [informe del 20 de diciembre](PRODUCTION-REVIEW.md) registra 213 pruebas de servidor, 301 de cliente, 16 de navegador y 43 comprobaciones HTTP aprobadas. Son resultados históricos en entornos aislados; no certifican la instalación del negocio ni sustituyen las pruebas tras nuevos cambios.

La actualización a Coffee TH cambia identidad y documentación; no acredita SaaS multicliente, facturación electrónica ni integración con WINMEN STORE.

## Verificación del cambio de identidad — 21 de diciembre

- Compilación de servidor y cliente: aprobada (`npm run build`).
- Lint de servidor y cliente: aprobado (`npm run lint`).
- Pruebas seleccionadas de navegación, panel administrativo y configuración: **14 aprobadas en 3 archivos**.
- Enlaces locales de la documentación: sin destinos inexistentes en la revisión.
- Nombres de paquetes y archivos de bloqueo npm: coherentes.

La batería completa de interfaz se interrumpió al no producir resultados; las 14 pruebas seleccionadas se completaron con `--pool=threads --maxWorkers=1`. No se ejecutaron de nuevo las pruebas de backend con base de datos ni las E2E. No se modificó `.env`, no se migró la base operativa ni se publicó contenido en redes.

## Actualización operativa del 21 de diciembre

Se resolvió el acceso mediante un usuario propio, se respaldó la base y se aplicó la migración pendiente. Las ocho migraciones están aplicadas, el esquema coincide con Prisma y los conteos de control se conservaron. `npm run doctor` es correcto. El [informe de actualización](DATABASE-UPDATE-20261221.md) detalla la evidencia.

## Verificación operativa del 22 de diciembre

Se creó un respaldo nuevo de la base local configurada y se restauró mediante `deploy/restore-db.ps1` en un clúster nuevo en `127.0.0.1:55441`. Los conteos de las **14 tablas públicas** coincidieron con el snapshot de solo lectura utilizado por el respaldo. El clúster de ensayo quedó detenido. `npm run doctor` volvió a aprobar después de la prueba. Consulta la [evidencia y sus límites](OPERATIONS-CHECK-20261222.md).

La comprobación `npm run prod:check` terminó sin errores bloqueantes, con pendientes de datos reales, correo y segunda ubicación de respaldo. PostgreSQL sigue activo con inicio manual. No se encontraron el servicio `HostalCofee`, las tareas programadas previstas, NSSM en PATH ni la regla `HostalCofee-LAN`. El Wi-Fi estaba en perfil público, con IP `192.168.1.5`. El usuario confirmó después que este es el equipo de desarrollo; estos resultados no acreditan la instalación del restaurante.

## Operación pendiente de confirmar

Los fallos anteriores de PostgreSQL detenido y autenticación rechazada quedaron resueltos el 21 de diciembre. La verificación del 22 confirmó conexión correcta; los pendientes actuales son los siguientes.

- [ ] Completar datos reales del establecimiento y confirmar privacidad y términos.
- [x] Crear y comprobar el respaldo previo, revisar conflictos de integridad y aplicar la migración operativa. La conciliación de cobros históricos con caja sigue siendo responsabilidad del negocio.
- [ ] Confirmar IP reservada, red privada y acceso desde celulares.
- [ ] Instalar el servicio y comprobar arranque tras reiniciar Windows.
- [ ] Programar respaldos y monitor con la cuenta correcta.
- [ ] Definir ubicación secundaria de respaldo.
- [x] Restaurar una copia de la base local configurada en un entorno separado y registrar el resultado: 14 tablas verificadas el 22 de diciembre en desarrollo. Debe repetirse con un respaldo del destino definitivo cuando esté instalado.
- [ ] Validar una jornada: abrir turno, pedir desde QR, cobrar, cerrar y contrastar reportes.

Estos puntos proceden de la revisión anterior. Deben cerrarse con evidencia del destino real. Las pruebas que crean datos ficticios requieren una instancia aislada.

## Integraciones opcionales

- [ ] Wompi: credenciales, endpoint HTTPS público y aceptación del pago.
- [ ] WhatsApp automático: credenciales y recepción comprobada.
- [ ] Correo: proveedor, remitente y recuperación verificada.

Su ausencia no impide presentar el alcance local; no anunciarlas como activas hasta validarlas.

## Presentación pendiente

- [ ] Renovar capturas de portada, menú móvil, QR, POS, turnos y reportes.
- [ ] Preparar datos ficticios en una instancia separada.
- [ ] Grabar un recorrido de 60–90 segundos.
- [ ] Revisar imágenes y video para evitar datos personales y credenciales.
- [ ] Definir enlace de portafolio o contacto real.
- [ ] Adaptar el [borrador para redes](PRESENTATION.md) al estado demostrado.

## Siguiente etapa

1. Completar aceptación con el restaurante y registrar incidencias.
2. Medir cierre de caja, correcciones de pedidos y esfuerzo de soporte.
3. Validar una segunda instalación con configuración y una versión común.
4. Definir implementación, mensualidad y soporte con costos reales.
5. Evaluar administración central e independencia de datos antes de ofrecer SaaS.

WINMEN STORE sigue siendo otro producto. La actualización no implementa una integración entre ambos.
