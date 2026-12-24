# Identidad de Coffee TH

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Documentación](https://img.shields.io/static/v1?label=Tipo&message=Documentaci%C3%B3n&color=2563eb)
<!-- coffee-th:badges:end -->

Actualización: 23 de diciembre de 2026.

## Nombre y descripción

Nombre oficial: **Coffee TH**. Descripción breve: sistema de gestión para restaurantes. Presentación extendida: menú digital, pedidos por QR, reservas, punto de venta, caja, turnos y reportes en una aplicación web.

Coffee TH identifica el software. Los datos reales del establecimiento se configuran por separado mediante `RESTAURANT_*`. No deben sustituirse por información ficticia.

La marca se aplica a navegación, portada, navegador, manifiesto, traducciones, mensajes predeterminados y documentación API. Los paquetes npm usan `coffee-th`, `coffee-th-client` y `coffee-th-server`.

`RESTAURANT_NAME` conserva prioridad para identificar al establecimiento. Si mantiene un nombre antiguo, el responsable debe actualizarlo según la identidad que corresponda. Esta actualización no modifica el contenido privado de `.env`.

## Compatibilidad

Se conservan estos identificadores internos para evitar alterar instalaciones:

| Identificador                                      | Motivo                                                  |
| -------------------------------------------------- | ------------------------------------------------------- |
| Carpeta interna `hostal-cofre/`                    | Rutas usadas por compilación y despliegue.              |
| Bases `hostal_cofee` y `hostal_cofee_test`         | No renombrar ni crear otra base por un cambio de marca. |
| Servicio `HostalCofee`, tareas y regla de firewall | Evitar duplicados y conservar monitoreo.                |
| Cookie y claves `hostal-*` del navegador           | Conservar sesiones, carrito y preferencias.             |
| Prefijo de respaldos y etiqueta técnica de logs    | Mantener rotación y procedimientos de recuperación.     |

El emisor de nuevas configuraciones 2FA es Coffee TH. Los autenticadores existentes pueden conservar la etiqueta anterior sin regenerar secretos.

El nombre solicitado para la carpeta principal de desarrollo es `Coffie_TH`. El intento del 23 de diciembre quedó bloqueado por un proceso que mantiene abierta la carpeta; el cambio físico sigue pendiente. Este nombre de carpeta no cambia la marca Coffee TH, los paquetes npm ni el nombre de la base de datos. Los scripts de operación resuelven la raíz desde su propia ubicación, sin depender del nombre de la carpeta principal.

El caché del service worker pasa a `coffee-th-v3`. Solo consulta su propia caché y elimina versiones anteriores de Coffee TH; conserva las de otras aplicaciones. Las páginas y el manifiesto dan prioridad a la respuesta actual del servidor. El registro se realiza desde el módulo de entrada, compatible con la política CSP de producción. Un acceso directo instalado puede necesitar actualizarse o reinstalarse según el navegador.

## Distinguir Coffee TH de WINMEN

La comprobación del 21 de diciembre encontró Coffee TH en `localhost:3001`, conectado a `hostal_cofee` en PostgreSQL `localhost:5432`. La configuración de producción revisada de WINMEN apunta al puerto web 3000 y a `winmen_prod` en PostgreSQL 5433; no se modificó ese proyecto.

Una dirección reutilizada puede conservar recursos del navegador de otra aplicación. Para comprobar Coffee TH con un origen de navegador distinto, abre `http://127.0.0.1:3001/` en el computador del servidor. Ese acceso no cambia la base ni el puerto. No se comprobó visualmente la pestaña del usuario: el acceso automatizado al navegador no estuvo disponible.

Pruebas de regresión: `node --test hostal-cofre/client/tests/sw-isolation.test.mjs`. Comprueban prioridad del servidor, aislamiento de WINMEN, conservación de otras cachés y exclusión de API, escrituras y otros orígenes.

## Material gráfico

Se conservan colores y recursos visuales. Las capturas de `docs/screenshots/` son históricas, anteriores al cambio de marca: deben renovarse antes de presentarlas como actuales. No hay un enlace público de demostración acreditado por esta documentación.
