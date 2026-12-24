# Revisión de privacidad y páginas legales

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Legal](https://img.shields.io/static/v1?label=Tipo&message=Legal&color=64748b)
<!-- coffee-th:badges:end -->

23 de diciembre de 2026. Equipo de desarrollo confirmado por el usuario; esta revisión no acredita una instalación de producción ni aprobación legal del establecimiento.

## Cambios realizados

- `/privacidad` y `/terminos` tienen encabezado, fecha de revisión, resumen, navegación entre documentos y contenido con títulos, listas, énfasis y enlaces utilizables. Por solicitud posterior del usuario, se retiraron el índice lateral y el aviso de preparación. El contenido procede de `PRIVACY.md` y `TERMS.md`, sin duplicar los textos en React.
- El renderizador acepta el subconjunto de Markdown de estos documentos; no interpreta HTML y solo crea enlaces locales o HTTPS. Los enlaces externos avisan de la nueva pestaña y llevan `noopener noreferrer`.
- El pie de página separa los enlaces legales, mejora su contraste y añade foco visible para teclado. Se retiró la afirmación no acreditada de actividad desde 2020.
- La página muestra el contacto público configurado en el servidor. Si falta correo, no inventa un destinatario ni muestra un botón inoperante. Nombre comercial no equivale a identidad legal confirmada.
- Se sustituyeron los textos genéricos por una descripción del tratamiento observado: cuenta, pedidos, reservas, auditoría, sesión, almacenamiento local y caché. Se retiró el supuesto consentimiento por navegar y las promesas de plazos, garantías y transferencias que no correspondían.
- Las fuentes Arima Madurai y Mulish se sirven localmente, con sus licencias OFL. El navegador ya no necesita conectar a Google Fonts al abrir la página.
- El QR para configurar 2FA se genera con `qrcode.react` en el navegador. Antes se construía una URL hacia un generador externo con el contenido de configuración. No se envían esos datos al generador externo en la versión corregida. No se modificaron claves, cuentas ni el funcionamiento del servidor de autenticación.

## Referencias y alcance normativo

Se utilizó como referencia el marco colombiano y su procedimiento de derechos, consultando la [Ley 1581 de 2012](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981) y la orientación de la [SIC](https://sedeelectronica.sic.gov.co/sites/default/files/publicaciones/Concepto%2025-167843.pdf). Se incorporaron criterios de transparencia y minimización descritos por la [Comisión Europea](https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/obligations_en).

La aplicabilidad del RGPD depende del establecimiento, la oferta y el tratamiento, como explica el [Comité Europeo de Protección de Datos](https://www.edpb.europa.eu/sme/learn-the-basics/data-protection-basics_en). Las reglas sobre cookies también alcanzan otras tecnologías de almacenamiento, según la [guía de ICO](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/what-are-storage-and-access-technologies/). No existe una certificación global obtenida por actualizar estos textos.

## Verificación

- Compilación de cliente: aprobada.
- Lint de cliente: aprobado.
- Pruebas seleccionadas: **48 aprobadas en cuatro archivos**, incluidos navegación de rutas, páginas de producción, cuenta/2FA y página legal. Se verificaron anclas, enlaces seguros, contacto ausente/configurado y generación local del QR.
- Edge sobre la interfaz compilada: rutas `/privacidad` y `/terminos`, escritorio de 1365 × 1000 y móvil de 390 × 844. Sin desbordamiento horizontal; fuentes locales cargadas, anclas y navegación comprobadas.
- En ese recorrido: **0 solicitudes externas, 0 errores JavaScript y 0 respuestas HTTP de error**.
- La API fue interceptada exclusivamente en Playwright con respuestas ficticias. No se conectó a PostgreSQL ni se registraron pedidos, cuentas o pagos.

Capturas y resultado privados en `.local/privacy-review/`: `privacy-1365.png`, `privacy-390.png`, `terms-1365.png`, `terms-390.png`, `cookies-1365.png`, `cookies-390.png` y `result.json`. No se repitió la batería completa ni se acreditó una revisión integral de accesibilidad o de proveedores externos.

## Ampliación de términos para acceso general

Se amplió `TERMS.md` para cubrir acceso desde la red local y por Internet, cuentas de clientes y personal, información previa, confirmación de operaciones, precios en COP, entrega, cancelaciones, pagos, propiedad intelectual, interrupciones y reclamaciones. No se atribuyen al software servicios SaaS, cobertura internacional ni integraciones no demostradas.

Privacidad y términos identifican la versión `2026-12-23.2`, posterior al ajuste visual solicitado. La página permite guardar una copia en texto de cada documento. Esa copia no es un comprobante de una compra ni una evidencia de aceptación contractual. Los enlaces de consulta aparecen además en cuenta, checkout, confirmación de pedido por QR y resumen de reserva; abren otra pestaña para conservar los datos introducidos. Los avisos no crean un registro de consentimiento ni una autorización de publicidad.

Se revisó la información previa al consumidor con referencia al [Estatuto del Consumidor colombiano](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306) y, como orientación condicionada a su aplicabilidad, a las [reglas europeas para ventas a distancia](https://europa.eu/youreurope/business/selling-in-eu/selling-goods-services/ecommerce-distance-selling/). Se evitan plazos universales de retracto, renuncias generales de responsabilidad o acuerdos de arbitraje no acreditados.

Compilación y lint de cliente aprobaron tras la ampliación. Se repitió el recorrido de Edge en ambas resoluciones; también se descargaron los términos y se comprobó que nombre, versión y contenido coinciden con `TERMS.md`. En esas páginas se mantuvieron cero solicitudes externas, errores JavaScript y respuestas HTTP fallidas. Las capturas de `.local/privacy-review/` corresponden ahora a esta versión ampliada.

La ejecución adicional aprobó **81 pruebas en siete archivos**: página legal, acceso/cuenta, pedido QR, checkout, formulario de reserva, páginas de producción y navegación general. Se utilizaron mocks; no se ejecutaron operaciones contra la base operativa. No se repitió la batería completa.

## Pendientes antes de tratar datos de clientes

El usuario indicó que la identificación del negocio y las condiciones comerciales se concretarán al negociar con el cliente final. No se inventaron datos ni se modificaron las condiciones de cancelación y devolución en esta revisión visual. Se ocultaron los campos de identificación y dirección sin configurar y se mantuvo una alternativa de atención directa cuando no hay correo. La retirada del aviso público no acredita que estos puntos hayan sido completados.

En esta revisión visual aprobaron la compilación y lint del cliente y **39 pruebas seleccionadas en tres archivos** (página legal, páginas de producción y navegación). La página conserva los títulos y sus identificadores, los enlaces entre documentos y la descarga de la versión actual; se retiraron el índice y la lógica que interpretaba el aviso de preparación.

- Confirmar identidad legal, NIT, domicilio, canal y área de atención del responsable, y aprobar los documentos para la operación concreta.
- Definir bases jurídicas, autorizaciones necesarias y su evidencia en cada punto de recogida. Esta entrega no incorpora un registro nuevo de consentimientos ni considera la navegación como autorización.
- Clasificar el almacenamiento según su finalidad, duración y jurisdicción; adaptar las preferencias persistentes y añadir controles de consentimiento antes de habilitar usos opcionales que lo requieran. No se añadió un banner que simule controlar servicios que no controla.
- Definir y aplicar conservación, eliminación, ciclo de respaldos y atención de solicitudes con responsables y plazos verificables. El texto no implementa eliminación automática ni exportación de datos.
- Revisar proveedores reales y garantías de transferencias antes de habilitar pagos, mensajería, correo o IA; validar también permisos de voz y datos sensibles.
- Determinar si alguna cuenta llegó a configurar 2FA con el generador externo anterior. En ese caso, evaluar como incidente y renovar la configuración afectada desde la versión corregida. Esta revisión no investigó uso histórico ni demuestra que un tercero haya utilizado esa información.
- Preparar HTTPS y controles de operación para el destino real, especialmente si se expone a Internet; la red privada por sí sola no cifra HTTP.

Los puntos legales del estado del proyecto permanecen pendientes hasta contar con la información y aceptación del establecimiento.
