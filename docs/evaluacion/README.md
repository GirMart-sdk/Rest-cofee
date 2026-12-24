# Informe del proyecto Coffee TH

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Evaluación](https://img.shields.io/static/v1?label=Tipo&message=Evaluaci%C3%B3n&color=7c3aed)
<!-- coffee-th:badges:end -->

Fecha: 23 de diciembre de 2026, hora de Colombia. Evaluación interna del repositorio y del equipo de desarrollo; no constituye una auditoría independiente ni aceptación de una instalación comercial.

## Resultado general

Coffee TH es un sistema funcional de gestión de restaurantes con una implementación considerable: menú, pedidos QR, reservas, POS, turnos, cobros, reportes y administración. Su lógica incorpora medidas de consistencia que superan una demostración básica. El nivel global observado es **producto funcional en validación**, con preparación parcial para una instalación local supervisada.

La madurez del código es mayor que la de su despliegue. No hay evidencia suficiente para declararlo servicio de producción aceptado, plataforma con alta disponibilidad o SaaS multicliente. La infraestructura definitiva, las condiciones del establecimiento y la aceptación de integraciones continúan pendientes.

## Inventario de archivos, carpetas y líneas

Se incluyen archivos versionados y archivos nuevos no ignorados por Git, presentes en el momento del inventario. Se excluyen `.git`, dependencias `node_modules`, `.local`, compilaciones, cachés, registros, respaldos y archivos privados ignorados. No se cuenta el espacio total ocupado en Windows ni se inspecciona el contenido del `.env`.

Las líneas físicas incluyen comentarios y líneas vacías; las no vacías también incluyen comentarios. No son una medición de complejidad, calidad o productividad. Los archivos binarios, como imágenes rasterizadas, fuentes y PDF, cuentan como archivos pero no reciben un conteo de líneas; los SVG y CSV sí se cuentan como texto. Los bloqueos npm se separan del código de aplicación. Los propios archivos de este informe están incluidos en su categoría.

<!-- inventory:start -->

| Medida                            | Cantidad |
| --------------------------------- | -------- |
| Archivos                          | 342      |
| Carpetas (sin raíz)               | 56       |
| Archivos de texto                 | 320      |
| Líneas físicas de texto           | 50528    |
| Líneas no vacías                  | 47105    |
| Documentos Markdown con insignias | 35       |
| Modelos Prisma                    | 13       |
| Migraciones                       | 8        |
| Archivos de pruebas .test/.spec   | 69       |
| Diagramas en anexos               | 18       |

| Área                            | Archivos | Líneas físicas |
| ------------------------------- | -------- | -------------- |
| Bloqueos de dependencias        | 3        | 15013          |
| Pruebas y soporte de pruebas    | 73       | 11928          |
| Frontend                        | 62       | 9333           |
| Backend                         | 61       | 5780           |
| Documentación y licencias       | 38       | 2793           |
| Infraestructura y configuración | 50       | 2308           |
| Automatización y herramientas   | 13       | 1676           |
| Informe e inventarios           | 4        | 977            |
| Base de datos                   | 10       | 655            |
| Recursos visuales y fuentes     | 28       | 65             |

| Extensión       | Archivos | Líneas físicas  |
| --------------- | -------- | --------------- |
| .json           | 16       | 16030           |
| .tsx            | 80       | 13375           |
| .ts             | 116      | 13233           |
| .md             | 35       | 2669            |
| .mjs            | 16       | 1777            |
| .ps1            | 13       | 882             |
| .yml            | 3        | 409             |
| .csv            | 2        | 401             |
| .sql            | 8        | 355             |
| .prisma         | 1        | 297             |
| (sin extensión) | 8        | 284             |
| .txt            | 2        | 186             |
| .css            | 2        | 170             |
| .example        | 3        | 169             |
| .js             | 4        | 105             |
| .py             | 1        | 87              |
| .svg            | 7        | 65              |
| .html           | 1        | 20              |
| .bat            | 1        | 11              |
| .toml           | 1        | 3               |
| .pdf            | 1        | Recurso binario |
| .ttf            | 4        | Recurso binario |
| .webp           | 17       | Recurso binario |

<!-- inventory:end -->

Archivos completos para consultar y filtrar:

- [Inventario de cada archivo](inventario-archivos.csv): ruta, área, extensión, bytes, líneas físicas y no vacías.
- [Inventario de cada carpeta](inventario-carpetas.csv): totales recursivos. No sumar filas entre sí: una carpeta padre contiene a sus hijas.
- [Métricas estructuradas](metricas.json): resumen y diez archivos de aplicación más extensos.
- [Generador reproducible](../../scripts/documentation-inventory.mjs): ejecutar `node scripts/documentation-inventory.mjs` desde la raíz; `--badges` actualiza también las insignias.

El inventario es una fotografía de esta revisión. Regenerarlo cambia las cifras si cambia el repositorio. Las proporciones por lenguaje de GitHub pueden diferir: utilizan su propia clasificación y exclusiones.

## Organización de las carpetas

| Carpeta                                    | Responsabilidad                                                                | Parte del producto entregable        |
| ------------------------------------------ | ------------------------------------------------------------------------------ | ------------------------------------ |
| `hostal-cofre/client/src`                  | Pantallas React, navegación, estado y comunicación con la API                  | Sí                                   |
| `hostal-cofre/client/public`               | Imágenes, fuentes locales y recursos estáticos                                 | Sí                                   |
| `hostal-cofre/server/src`                  | Rutas, permisos, servicios de negocio e integraciones                          | Sí                                   |
| `hostal-cofre/server/prisma`               | Esquema de datos e historial de migraciones                                    | Sí                                   |
| `hostal-cofre/server/scripts`              | Inicio, preparación, diagnóstico y ensayos aislados                            | Sí                                   |
| `e2e`                                      | Recorridos automatizados de navegador                                          | Herramientas de validación           |
| `deploy`                                   | Instalación Windows, red, servicio, respaldo y restauración                    | Herramientas de operación            |
| `.github` y `.husky`                       | Automatización remota y controles locales de cambios                           | Herramientas de calidad              |
| `docs`                                     | Guías, arquitectura, evidencia histórica y evaluación                          | Documentación                        |
| `scripts`                                  | Mantenimiento de documentación e inventario                                    | Herramientas de mantenimiento        |
| `.local`                                   | Entornos de ensayo, modelos, respaldos de comprobación y herramientas privadas | No se versiona                       |
| `backups`, `logs` y salidas de compilación | Datos locales y resultados generados                                           | Excluidos del inventario versionable |

## Cómo se determina el nivel

La escala es editorial y se aplica por área, no por cantidad de líneas. **N0:** sin evidencia. **N1:** definido o diseñado. **N2:** implementado con validación parcial. **N3:** comprobado de forma repetible en desarrollo o ensayo aislado. **N4:** aceptado y sostenido con evidencia del destino real. Un N3 no equivale a una certificación; un N2 puede ser suficiente para continuar un piloto acompañado.

| Área                                 | Nivel observado               | Evidencia y límite principal                                                                                                    |
| ------------------------------------ | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Arquitectura                         | N3: estructura comprobable    | Monolito modular, servicios y base compartida, arquitectura documentada; algunas rutas acceden directamente a datos             |
| Lógica de negocio                    | N3 en entorno de ensayo       | Transacciones, idempotencia, caja y reservas con evidencia histórica; falta jornada aceptada del restaurante                    |
| Interfaz y experiencia               | N3 en desarrollo              | Pantallas públicas y administrativas con pruebas históricas; falta material comercial renovado y aceptación con usuarios reales |
| Datos y recuperación                 | N3 en desarrollo              | Migraciones y restauración aislada documentadas; repetir recuperación y segunda copia en destino final                          |
| Seguridad de aplicación              | N2: controles implementados   | Autorización, sesiones, validación, límites y auditoría; revisión actual parcial y sin auditoría independiente                  |
| Infraestructura y operación          | N2: herramientas preparadas   | Scripts de servicio, monitor y respaldo; arranque y tareas definitivas no acreditados                                           |
| Integración y entrega continua       | N1: activación por corregir   | CI definida para `master` mientras la rama utilizada es `main`                                                                  |
| Integraciones externas               | N2 de implementación          | Código para Wompi, WhatsApp y correo; aceptación real pendiente                                                                 |
| Privacidad y condiciones comerciales | N1: definición pendiente      | Textos presentes; faltan decisiones y datos del responsable final                                                               |
| Documentación                        | N3: documentación organizada  | Guías, anexos con diagramas, informe general y evidencias fechadas; conservar correspondencia con cada versión                  |
| Escalabilidad y disponibilidad       | N1 para operación distribuida | Diseño para una instalación; eventos, métricas y otros estados residen en un proceso                                            |

**Nivel global: N2, producto funcional en validación.** No se promedian las filas: la operación depende de cerrar las condiciones del destino. Las cifras históricas de pruebas no sustituyen aceptación ni disponibilidad continuada.

## Infraestructura

La aplicación principal utiliza Node.js, Express, Prisma y PostgreSQL. React y Vite producen la interfaz. En producción el servidor puede servir el cliente compilado. Un proxy HTTPS es una opción de publicación; la LAN puede funcionar sin dominio. Python está asociado al piloto de transcripción de voz, no al arranque ordinario del sistema de restaurante.

Hay scripts para preparar la red privada, instalar el proceso mediante NSSM, programar respaldos, monitorizar, restaurar y desplegar versiones separadas. Su existencia demuestra preparación técnica, no instalación. No se verificó una instalación definitiva ni un reinicio de aceptación durante esta revisión.

En la consulta actual a Windows aparecieron `postgresql-D` detenido con inicio manual y `postgresql-x64-18` detenido y deshabilitado. No se obtuvo un servicio `HostalCofee` ni un ejecutable NSSM en PATH. La consulta no devolvió tareas cuyos nombres coincidieran con Hostal, Coffee o Cofre; no descarta tareas registradas bajo otro nombre o no visibles para esta cuenta. Tampoco se obtuvo un perfil de red que permitiera confirmar su categoría. Un clúster iniciado manualmente por otro mecanismo no queda descartado por estos resultados.

No se arrancaron servicios ni se modificaron firewall, tareas o base de datos. La situación del equipo de desarrollo no demuestra la del restaurante. El punto de partida operativo debe ser comprobar disponibilidad y diagnóstico en el destino antes de una demostración.

## Seguridad

| Aspecto      | Evidencia del código o la revisión                                               | Límite a considerar                                                                                          |
| ------------ | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Acceso       | Middleware de autenticación y rol administrativo consultan al usuario vigente    | Dos roles principales; no hay evidencia de permisos detallados por cargo                                     |
| Sesiones     | Acceso en memoria, renovación HttpOnly, rotación y revocación                    | Su protección efectiva depende también de configuración y transporte                                         |
| Cuentas      | Contraseñas procesadas con hash, segundo factor opcional y bloqueo por intentos  | Falta validar adopción y operación de estas medidas por el personal final                                    |
| Entradas     | Validación, comprobación de origen, límite JSON y límites de solicitudes         | Revisión estática y pruebas previas no prueban ausencia de fallos                                            |
| Navegador    | Cabeceras de seguridad y política de contenido en producción                     | En LAN HTTP el transporte no está cifrado; HTTPS debe configurarse para publicación                          |
| Operaciones  | Autorización de pedido, importes calculados en servidor y reintentos controlados | Deben mantenerse pruebas de regresión sobre cambios de cobros y permisos                                     |
| Evidencia    | Auditoría y registros con identificador de solicitud                             | La auditoría no es transaccional en todos los caminos; falta política de retención y supervisión del destino |
| Secretos     | `.env`, tokens locales y respaldos ignorados por Git                             | El inventario no es un escaneo del historial ni acredita protección del equipo o disco                       |
| Dependencias | Tres consultas actuales a npm sin avisos conocidos                               | Una consulta sin avisos no certifica seguridad ni cubre todas las dependencias fuera de npm                  |
| Recuperación | Respaldo y restauración de desarrollo documentados                               | No se acreditó cifrado del almacenamiento ni copia secundaria definitiva                                     |

No se realizaron ensayos intrusivos, pruebas de carga o explotación. Tampoco se modificaron mecanismos criptográficos. Para una exposición pública hace falta revisar el despliegue concreto, transporte, accesos, operación de incidentes y dependencias en la fecha de publicación.

## Lógica del negocio

Las decisiones más sólidas están en la consistencia de las ventas. El servidor toma precios vigentes, usa importes decimales, guarda el precio de la línea y admite claves de idempotencia. Pedidos, pagos y turnos coordinan cambios con transacciones. La base añade unicidad para un solo turno abierto.

Se distingue preparación del pedido de estado del pago, y turno de creación de turno de cobro. El POS con pago inmediato exige turno abierto. El pago posterior de un pedido puede quedar sin turno de cobro si no hay uno abierto; esto merece una decisión explícita del negocio y seguimiento en la conciliación. Cancelar un pedido pagado requiere revisión, no supone devolución automática.

Las reservas comprueban horario, capacidad y solapamientos cuando hay mesa asignada. Un listado de mesas o una reserva sin mesa no garantiza un cupo concreto. Las actualizaciones administrativas por SSE facilitan la operación, pero no constituyen una cola persistente: los clientes deben reconectar y recuperar el estado vigente.

El webhook de Wompi contrasta la transacción con el proveedor y registra eventos para evitar duplicaciones. WhatsApp se intenta después de guardar el pedido; un fallo de mensajería no revierte la venta. Es necesario supervisar fallos si se espera entrega garantizada de notificaciones.

## Verificaciones de esta revisión

| Comprobación                                    | Resultado y alcance                                                                                                                                                                                                                          |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`                                  | Aprobado en servidor y cliente                                                                                                                                                                                                               |
| `npm audit --json` en raíz, servidor y cliente  | Cero avisos de nivel informativo, bajo, moderado, alto o crítico en las tres consultas actuales                                                                                                                                              |
| Compilación de servidor y cliente               | Aprobada con `npm run build`; compilación del cliente repetida y aprobada después de añadir las insignias                                                                                                                                    |
| Pruebas del cliente                             | La ejecución completa se interrumpió al permanecer sin resultados tras varios minutos; no se contabiliza como aprobada ni se mide nueva cobertura. Las cuatro pruebas focalizadas de las páginas legales aprobaron tras añadir las insignias |
| Backend con base de datos, E2E y seguridad HTTP | No ejecutados en esta revisión; requieren una instancia aislada preparada                                                                                                                                                                    |
| Servicios, tareas y NSSM                        | Consulta de solo lectura, con las limitaciones descritas en infraestructura                                                                                                                                                                  |
| Archivos de entorno privados                    | No se leyó su contenido ni se publicó                                                                                                                                                                                                        |
| Insignias y enlaces del informe                 | 35 documentos con insignias; enlaces locales del informe y consistencia del inventario comprobados                                                                                                                                           |

El primer intento de compilación y de pruebas del cliente no pudo iniciar procesos auxiliares por una restricción `EPERM` del entorno de ejecución. Se reintentó con el permiso de ejecución correspondiente. Esto se distingue de un fallo funcional de la aplicación.

Como contexto histórico, el [estado del proyecto](../PROJECT-STATUS.md) registra una ejecución previa con 247 pruebas del servidor, 330 del cliente y 16 E2E aprobadas en aislamiento. El [informe del 20 de diciembre](../PRODUCTION-REVIEW.md) contiene las cifras de cobertura de aquella versión. No se presentan como mediciones nuevas. La [prueba de recuperación](../OPERATIONS-CHECK-20261222.md) documenta la restauración de catorce tablas públicas en desarrollo, incluida la tabla interna de migraciones.

## Prioridades para avanzar

| Prioridad | Trabajo concreto                                                                     | Evidencia de cierre                                                                  |
| --------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| Alta      | Alinear los disparadores de CI con `main` y revisar el estado remoto                 | Una ejecución completa aprobada para el commit publicado                             |
| Alta      | Preparar y comprobar el servidor final: PostgreSQL, servicio, cuenta, red y arranque | Registro de diagnóstico y acceso tras reiniciar Windows                              |
| Alta      | Acordar responsable, contacto y condiciones del establecimiento                      | Configuración y documentos aprobados por el cliente final                            |
| Alta      | Programar respaldo, segunda copia y prueba de recuperación                           | Tareas ejecutadas por la cuenta correcta y restauración del respaldo del destino     |
| Alta      | Aceptar una jornada completa de operación                                            | QR, venta, cobro, cierre y reportes conciliados, sin datos ficticios en la base real |
| Media     | Decidir cómo tratar pagos sin turno de cobro y casos de cancelación                  | Reglas aprobadas y pruebas de los casos de negocio                                   |
| Media     | Validar cada integración que se ofrezca como activa                                  | Pago aceptado, mensaje recibido o recuperación por correo comprobada                 |
| Media     | Mantener evidencia nueva de backend, E2E y cobertura tras cambios relevantes         | Resultados fechados en una instancia aislada                                         |
| Evolución | Definir objetivos de carga, recuperación y disponibilidad                            | Mediciones y acuerdos de servicio para el alcance vendido                            |
| Evolución | Diseñar aislamiento de datos antes de ofrecer SaaS multicliente                      | Arquitectura y pruebas específicas para esa modalidad                                |

No se modificó la configuración CI ni la infraestructura como parte de este informe. La primera fila identifica un problema observado y deja concreta su comprobación de cierre.

## Insignias de los documentos

Cada documento Markdown propio recibe dos insignias: identidad de Coffee TH y tipo de documento. Son etiquetas estáticas de organización, no pruebas aprobadas, certificados legales, porcentajes de cobertura ni garantías de seguridad. Se sirven desde Shields.io al visualizar el Markdown en un lector que carga imágenes remotas.

Las insignias se colocan después del título y antes del contenido. En `PRIVACY.md` y `TERMS.md` quedan fuera de las secciones que presenta el lector legal de la aplicación; no se añaden imágenes externas a esas pantallas. La descarga del documento fuente incluye su encabezado Markdown. No se modifican las cláusulas, la fecha ni la versión legal por este cambio de presentación.

## Fuentes internas

- [Arquitectura y diagramas](../arquitectura/anexos-tecnicos/README.md).
- [Servidor](../../hostal-cofre/server/src/index.ts), [permisos](../../hostal-cofre/server/src/middleware/auth.ts) y [esquema de datos](../../hostal-cofre/server/prisma/schema.prisma).
- [Flujo CI](../../.github/workflows/ci.yml) y [scripts de despliegue](../../deploy/README.md).
- [Alcance de seguridad](../../SECURITY-REPORT.md), [estado](../PROJECT-STATUS.md) y [revisión de privacidad](../PRIVACY-REVIEW-20261223.md).

Las valoraciones se basan en estas evidencias y en las comprobaciones indicadas. Las insignias y el volumen de código no elevan por sí mismos la madurez del producto.
