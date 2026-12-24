# Changelog

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Documentación](https://img.shields.io/static/v1?label=Tipo&message=Documentaci%C3%B3n&color=2563eb)
<!-- coffee-th:badges:end -->

[![Proyecto](https://img.shields.io/badge/Proyecto-Coffee%20TH-brightgreen.svg)](README.md)
[![Versión](https://img.shields.io/badge/Versión-1.1.0-blue.svg)](CHANGELOG.md)
[![Licencia: DEVCO Propietaria](https://img.shields.io/badge/Licencia-DEVCO%20Propietaria-red.svg)](LICENSE)
![Actualizado](https://img.shields.io/badge/Actualizado-Diciembre%202026-orange.svg)

[![Semantic Versioning](https://img.shields.io/badge/SemVer-2.0.0-blue.svg)](https://semver.org/lang/es/)
[![Security](https://img.shields.io/badge/Security-Hardened-red.svg)](SECURITY.md)

---

Este archivo resume los **cambios importantes** de Coffee TH por versión, en lenguaje general.

---

## [Unreleased]

### 2026-12-21 — Piloto de voz en desarrollo

- Pantalla de dictado y texto con comandos en español, consultas de menú, mesas, pedidos y reservas.
- Borradores con confirmación, caducidad, comprobación de permisos, control de reintentos y auditoría.
- Pedidos pendientes de pago y reservas mediante los servicios existentes; sin ejecución de cobros.
- Perfil y clúster PostgreSQL independientes, credenciales locales y cookie de sesión exclusiva del piloto.
- Interpretación local por defecto e integración opcional con salidas estructuradas de OpenAI.
- Pruebas de interfaz, captura simulada y comprobación HTTP del entorno de ensayo; guía en `docs/VOICE-PILOT.md`.

### 2026-12-21 — Coffee TH

- Arranque local con comprobación de configuración, archivos compilados y conexión real a PostgreSQL; informa errores antes de iniciar la aplicación.
- Diagnóstico `npm run doctor`, acceso Windows `iniciar.bat` y reemplazo del iniciador antiguo por un flujo sin creación de bases, `db push` ni seed automáticos. El despliegue explícito con `-Production` conserva su procedimiento independiente.

- Nombre unificado en interfaz pública y administrativa, navegador, manifiesto, traducciones, mensajes predeterminados, API y configuración de nuevos registros 2FA.
- Metadatos npm actualizados; rutas, bases, servicio, sesiones y claves de almacenamiento existentes se conservan por compatibilidad.
- Nuevo centro documental, guía de uso, estado del proyecto, identidad y kit de presentación con borradores para redes.
- Requisitos alineados al despliegue local; integraciones externas identificadas como opcionales y pendientes de configuración.
- Retirados de la portada la historia y los indicadores comerciales de ejemplo sin evidencia.

Las entradas anteriores describen el historial del proyecto. No acreditan que Wompi, WhatsApp o el despliegue externo estén habilitados actualmente. El [estado vigente](docs/PROJECT-STATUS.md) y la [revisión del 20 de diciembre](docs/PRODUCTION-REVIEW.md) detallan las condiciones.

### Novedades

- Backlog de pendientes completado: se resolvieron los 65 hallazgos de calidad y seguridad
  identificados en el diagnóstico del proyecto.
- Nuevo **panel de auditoría** y nuevo **panel de pagos** en el área administrativa.
- **Autenticación en dos pasos (2FA)** para mayor seguridad de las cuentas.
- **Reportes semanales**, resumen de ventas por turno y **búsqueda de pedidos**.
- Mejoras de seguridad, rendimiento y experiencia de uso en general.
- La sesión se mantiene activa de forma segura, sin guardar datos sensibles en el navegador.

---

## [1.1.0] - 2026-08-08

### Novedades

- **Monitoreo del sistema**: permite detectar y atender problemas a tiempo.
- **Notificaciones por WhatsApp** mejoradas.
- **Pagos en línea (Wompi)** listos para operar en producción.
- **Pruebas automatizadas de extremo a extremo** (E2E) y mayor cobertura de pruebas.
- **Despliegue automático** en servidores Windows con acceso seguro (HTTPS).
- Mejoras en el flujo de integración continua (CI).

---

## [1.0.0] - 2026-07-16

### Novedades

- Primera versión estable del sistema: cuentas de usuario, menú digital, pedidos,
  reservas, pagos, panel administrativo, seguridad en varias capas y pruebas automatizadas.

---

## [0.1.0] - 2026-07-01

### Novedades

- Estructura inicial del proyecto y configuración básica.

---

## Referencias de Versiones

- **MAJOR**: Cambios incompatibles con versiones anteriores.
- **MINOR**: Funcionalidades nuevas compatibles.
- **PATCH**: Correcciones de bugs compatibles.

---

## Licencia

[![Licencia: DEVCO Propietaria](https://img.shields.io/badge/Licencia-DEVCO%20Propietaria-red.svg)](LICENSE)

Este proyecto se distribuye bajo una **Licencia de Uso Propietario DEVCO - Versión Comercial**.
Copyright (c) 2026 GirMart-SDK. Para más detalles, consulte el archivo [LICENSE](LICENSE).
