# Coffee TH — alcance de seguridad documentado

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Seguridad](https://img.shields.io/static/v1?label=Tipo&message=Seguridad&color=b45309)
<!-- coffee-th:badges:end -->

Revisión documental: 21 de diciembre de 2026. Este resumen no es una certificación ni una auditoría independiente.

## Controles del proyecto

- Contraseñas con hash, límites de intentos y segundo factor opcional.
- Sesiones renovables y revocables; renovación mediante cookie HttpOnly.
- Autorización administrativa y validación de entradas en servidor.
- Registro de auditoría, comprobación de origen y límites de solicitudes.
- Cobros transaccionales, importes decimales y protección frente a reintentos.
- Comprobaciones separadas del proceso y de PostgreSQL.
- Scripts de respaldo, verificación, copia secundaria y restauración.

## Condiciones operativas

La instalación LAN prevista utiliza HTTP en red privada: eso no cifra el tráfico. HTTPS depende del despliegue configurado y se requiere para los endpoints públicos de proveedores como Wompi.

Los scripts de respaldo no acreditan cifrado del archivo o del disco. El responsable debe configurar y comprobar la protección del almacenamiento y los permisos del destino. La existencia de scripts tampoco demuestra que haya tareas programadas activas.

Las cuentas y credenciales de integraciones deben configurarse en el destino. No se deben exponer archivos `.env`, tokens, datos personales ni copias de la base en material público.

## Evidencia y límites

La [revisión del 20 de diciembre](docs/PRODUCTION-REVIEW.md) recoge resultados de pruebas aisladas y pendientes del entorno operativo. Cualquier cambio posterior requiere sus comprobaciones correspondientes. El [estado del proyecto](docs/PROJECT-STATUS.md) distingue tareas abiertas y alcance actual.

## Reportes

El mantenedor debe confirmar un canal privado de contacto. No se ha acreditado un buzón de seguridad público; las direcciones antiguas de ejemplo se retiraron. No publiques secretos ni detalles de una vulnerabilidad en incidencias públicas. Consulta la [política de seguridad](SECURITY.md).

Software propietario: [LICENSE](LICENSE). Titularidad y condiciones de distribución sin cambios.
