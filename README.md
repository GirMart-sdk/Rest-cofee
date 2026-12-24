# Coffee TH — gestión del restaurante

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Documentación](https://img.shields.io/static/v1?label=Tipo&message=Documentaci%C3%B3n&color=2563eb)
<!-- coffee-th:badges:end -->

Aplicación de menú, pedidos por QR, reservas, caja, turnos, reportes y administración. React y TypeScript en la interfaz; Express, Prisma y PostgreSQL en el servidor.

## Estado y presentación

[Informe del proyecto](docs/evaluacion/README.md): inventario de archivos, carpetas y líneas, con evaluación de infraestructura, seguridad, lógica y madurez.

Piloto de voz para desarrollo: `npm run dev:voice`. Utiliza una base independiente y se abre en `http://127.0.0.1:3312/admin/asistente`; las credenciales están en `.local/voice-pilot/access.txt`. Consulta la [guía del piloto](docs/VOICE-PILOT.md). No se activa en la instalación operativa.

Identidad y documentación actualizadas el **21 de diciembre de 2026**. Coffee TH es el nombre actual del sistema anteriormente identificado como Hostal Cofre / Hostal Cofee y mencionado como Rescofi durante su preparación comercial.

La última revisión técnica documentada es del **20 de diciembre de 2026**, en entornos aislados. La aceptación de la instalación del restaurante sigue pendiente de confirmación; consulta el [estado y próximos pasos](docs/PROJECT-STATUS.md).

| Área                     | Alcance                                                                   |
| ------------------------ | ------------------------------------------------------------------------- |
| Cliente                  | Menú digital, carrito, QR de mesa y reservas.                             |
| Operación                | POS, pedidos, mesas, cobros, turnos y reportes.                           |
| Administración           | Menú, cuentas, pagos y auditoría.                                         |
| Integraciones opcionales | Wompi, WhatsApp automático y correo requieren configuración y pruebas.    |
| Despliegue               | Red local del restaurante; no acredita un SaaS compartido entre empresas. |

[Centro de documentación](docs/README.md) · [Guía de uso](docs/USER-GUIDE.md) · [Requisitos](02-TRD.md) · [Identidad](docs/BRAND.md) · [Kit para redes](docs/PRESENTATION.md).

Las capturas de `docs/screenshots/` son históricas y deben renovarse para representar Coffee TH.

## Funcionamiento local

Para el inicio cotidiano desde la raíz:

```powershell
npm start
```

También puedes ejecutar `./start.ps1` o abrir `iniciar.bat`. El inicio comprueba la compilación, la configuración y la conexión real a PostgreSQL antes de abrir el servidor. No crea bases, aplica migraciones ni carga datos. `npm run doctor` revisa la conexión y las tablas principales sin iniciar la aplicación. Si falta compilar, ejecuta `npm run build` o `./start.ps1 -Build`.

La terminal permanece ocupada mientras el servidor está activo; abre `http://localhost:3001` en el navegador del computador. Usa Ctrl+C para detenerlo. Un mensaje `token cleanup failed` con `PrismaClientInitializationError` requiere revisar PostgreSQL, credenciales o configuración; no significa que el servidor esté esperando otro comando.

El despliegue principal funciona en el computador del restaurante y en celulares conectados al mismo Wi-Fi. **No requiere dominio ni Caddy.** La dirección configurada en esta revisión es `http://192.168.1.5:3001`; reserva la IP del servidor en el router.

La guía completa está en [deploy/LOCAL.md](deploy/LOCAL.md). Para un servicio de Windows, consulta [deploy/README.md](deploy/README.md).

## Preparación

Requisitos: Node.js 22.13 o superior, PostgreSQL y npm. Copia `hostal-cofre/server/.env.example` a `.env` y configura la conexión y un secreto de sesión real. Los archivos `.env` no se versionan.

```powershell
npm ci
npm ci --prefix hostal-cofre/server
npm ci --prefix hostal-cofre/client
npm run db:generate --prefix hostal-cofre/server
npm run build
npm run prod:check
```

Para una base nueva aplica `npm run db:deploy --prefix hostal-cofre/server`. **Antes de migrar una base existente, verifica el respaldo y revisa datos históricos.** La migración no decide cuáles pedidos pendientes fueron cobrados ni elimina duplicados.

En producción, `npm run db:seed --prefix hostal-cofre/server` crea únicamente el administrador configurado, sin clientes ni platos de demostración. El menú real se carga desde Administración.

```powershell
# PowerShell como administrador, para el acceso por Wi-Fi:
./deploy/setup-lan.ps1 -ServerIp 192.168.1.5
# Arranque en la terminal, una vez preparada la base:
./deploy/start-local.ps1
```

## Operación

- Un pedido nuevo queda pendiente de cobro. El POS registra el pedido y el pago confirmado de forma atómica; comprueba el efectivo recibido.
- Caja y reportes cuentan pagos confirmados. Conservan el turno de creación del pedido y el de cobro por separado; las fechas usan la hora de Colombia.
- Los precios se guardan con decimales exactos. Los recibos y las claves de reintento son únicos.
- Las reservas validan capacidad, fecha, hora y ocupación. Las solicitudes concurrentes se serializan para evitar doble reserva.
- Las sesiones usan cookies HttpOnly para renovación. Las cookies se adaptan a HTTP local o HTTPS; no se exige un dominio para trabajar en LAN.
- `/api/live` comprueba el proceso y `/api/health` comprueba también PostgreSQL.

## Integraciones opcionales

Wompi y WhatsApp automático permanecen desactivados hasta configurar sus credenciales. Wompi usa checkout alojado y confirmación por webhook: para recibir eventos necesita una URL HTTPS accesible desde Internet, aunque la aplicación siga siendo local. La recuperación por correo requiere remitente y proveedor configurados; también existe recuperación por administrador.

No se muestran teléfonos ni direcciones de ejemplo cuando faltan datos del negocio. Completa los campos `RESTAURANT_*` de `.env`.

## Verificación

```powershell
npm run lint
npm run test
npm run test:client
npm run test:coverage
npm run build
npm run audit
```

Las pruebas del servidor emplean exclusivamente `hostal_cofee_test` en el servidor PostgreSQL indicado por el entorno. Usa un PostgreSQL de pruebas separado; no ejecutes la batería contra una instancia operativa. Las pruebas HTTP independientes y E2E requieren un servidor aislado. [Guía E2E](e2e/README.md).

## Despliegue y recuperación

`deploy/deploy.ps1` compila una release separada, respalda la base, migra y actualiza el servicio NSSM. Conserva la versión previa. Los scripts de respaldo validan el archivo, generan una suma de verificación y admiten una segunda ubicación de almacenamiento. La restauración es transaccional y requiere confirmar el destino.

La guía local describe los campos todavía pendientes del negocio y cómo activar las integraciones. La documentación de API se encuentra en `/api/docs`; en producción requiere autenticación administrativa.

## Documentación

- [Guía local](deploy/LOCAL.md)
- [Servicio de Windows](deploy/README.md)
- [Pruebas de navegador](e2e/README.md)
- [Privacidad](PRIVACY.md) y [términos](TERMS.md): confirmar datos y contenido con el responsable del negocio.
- [Licencia propietaria](LICENSE)
