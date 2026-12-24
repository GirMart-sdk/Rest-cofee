# Coffee TH — requisitos técnicos y alcance

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Arquitectura](https://img.shields.io/static/v1?label=Tipo&message=Arquitectura&color=2563eb)
<!-- coffee-th:badges:end -->

Actualizado el 21 de diciembre de 2026.

## Propósito y usuarios

Coffee TH reúne la atención digital y la gestión de un restaurante. El cliente consulta menú, pide y reserva; administración gestiona pedidos, mesas, cobros, turnos y reportes. El flujo QR de mesa admite pedidos sin exigir una cuenta.

## Arquitectura

Para conocer el funcionamiento, las conexiones y la organización de la información con lenguaje general, consulta la [descripción del sistema](docs/arquitectura/README.md).

| Capa              | Implementación                                      |
| ----------------- | --------------------------------------------------- |
| Interfaz          | React, TypeScript, Vite y Tailwind CSS              |
| Servidor          | Node.js, Express y TypeScript                       |
| Datos             | PostgreSQL y Prisma; importes con decimales exactos |
| Eventos           | SSE para cambios de la operación                    |
| Sesiones          | Tokens de acceso y renovación con cookie HttpOnly   |
| Verificación      | Vitest, Testing Library y Playwright                |
| Operación Windows | PowerShell y servicio mediante NSSM                 |

## Funciones

- Menú digital, carrito y pedidos de mesa, tienda y domicilio sujetos a configuración.
- Pedidos por QR y gestión administrativa.
- Reservas con validación de horario, capacidad y ocupación.
- POS, cobros, turnos y reportes; distinción entre pedido pendiente y pago confirmado.
- Administración de menú, pagos y auditoría.
- Inicio de sesión, recuperación y segundo factor opcional.

## Integraciones opcionales

Wompi utiliza checkout alojado y confirmación por webhook. Requiere credenciales y un endpoint HTTPS público accesible al proveedor. La aplicación principal puede permanecer en LAN.

WhatsApp automático y recuperación por correo requieren cuentas, credenciales y pruebas. Abrir WhatsApp no confirma el envío. Registrar un método de pago no demuestra una transferencia bancaria.

## Entorno

Node.js 22.13 o superior, npm y PostgreSQL accesible desde el servidor. El destino principal es un computador del restaurante y navegadores en su misma red privada; no requiere dominio ni Caddy. Publicar el servicio en Internet requiere otra revisión de configuración y HTTPS.

El manifiesto y el service worker no acreditan operación completa sin servidor o base de datos. La instalación PWA depende del navegador y del contexto seguro disponible.

## Aceptación y límites

Comprobar acceso desde computador y celular, pedido, cobro, cierre de turno, reportes, arranque tras reinicio y restauración de respaldo en un entorno separado.

Este documento no acredita capacidad comercial, cantidad de usuarios simultáneos, facturación electrónica o aislamiento de múltiples empresas en un SaaS compartido. Esas capacidades requieren evaluación específica.

[Instalación](deploy/LOCAL.md), [estado](docs/PROJECT-STATUS.md), [evidencia histórica](docs/PRODUCTION-REVIEW.md), [pruebas E2E](e2e/README.md) y [licencia propietaria](LICENSE).
