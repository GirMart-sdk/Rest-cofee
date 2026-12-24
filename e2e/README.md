# Pruebas completas en navegador

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Pruebas](https://img.shields.io/static/v1?label=Tipo&message=Pruebas&color=0f766e)
<!-- coffee-th:badges:end -->

Coffee TH · Revisión documental: 21 de diciembre de 2026. Los nombres técnicos históricos se conservan por [compatibilidad](../docs/BRAND.md). Consulta el [estado del proyecto](../docs/PROJECT-STATUS.md) antes de operar o presentar el sistema.

La batería comprueba navegación, login y renovación de sesión HTTP local, menú, carrito, pedido por QR, reserva persistida, cobro POS y cierre de caja. Un error de la API no se acepta como compra satisfactoria.

## Aislamiento

Usa una base exclusiva cuyo nombre termine en `_test`. El servidor debe arrancar con `TEST_INSTANCE=e2e`; se niega a hacerlo sobre otro nombre. Playwright comprueba esa marca antes de ejecutar las pruebas. Nunca apuntes la batería a datos operativos.

Instala dependencias de raíz, servidor e interfaz; aplica las migraciones en la base de pruebas y carga datos ficticios con el seed en `NODE_ENV=development`. Define las credenciales de administrador y cliente de prueba mediante variables de entorno.

Compila con `npm run build` y arranca el servidor compilado en una terminal:

```powershell
$env:NODE_ENV='production'
$env:APP_MODE='local'
$env:TEST_INSTANCE='e2e'
$env:HOST='127.0.0.1'
$env:PORT='3311'
$env:CORS_ORIGIN='http://127.0.0.1:3311'
$env:WOMPI_ENABLED='false'
# Define también DATABASE_URL y JWT_SECRET de pruebas.
npm run start
```

En otra terminal, desde la raíz, define las mismas credenciales del administrador de prueba:

```powershell
$env:E2E_BASE_URL='http://127.0.0.1:3311'
npx playwright install chromium
npm run test:e2e
```

Si Edge está instalado en Windows, puedes usar `PLAYWRIGHT_CHANNEL=msedge`. El reporte HTML queda en `playwright-report` y las trazas en `test-results/playwright`. Los tests crean datos ficticios: prepara una base limpia al repetirlos.

Las capturas de documentación se ejecutan por separado con `npm run test:e2e:docs`.

## Seguridad HTTP

`npm run test:security` también exige la marca `TEST_INSTANCE=e2e` y crea usuarios ficticios propios; no usa las credenciales del administrador real. Arranca para esta batería una instancia aislada nueva en `NODE_ENV=development`, como hace CI, e instala también las dependencias del cliente para Vite. Define `TEST_URL` y `CORS_ORIGIN` con la dirección de esa instancia. El modo desarrollo permite ejecutar la secuencia completa sin agotar el límite por IP de producción; las protecciones de producción se conservan y se comprueban por separado.
