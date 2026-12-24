# Contribuir a Coffee TH

<!-- coffee-th:badges:start -->

![Coffee TH](https://img.shields.io/static/v1?label=Coffee%20TH&message=Proyecto&color=166534) ![Tipo: Colaboración](https://img.shields.io/static/v1?label=Tipo&message=Colaboraci%C3%B3n&color=64748b)
<!-- coffee-th:badges:end -->

Revisión documental: 21 de diciembre de 2026.

## Licencia y participación

El proyecto es propietario. Contribuir no concede permiso de redistribución. Se conserva la condición de cesión de derechos de las contribuciones al propietario bajo los términos de [LICENSE](LICENSE). Respeta el [código de conducta](CODE_OF_CONDUCT.md) y somete los cambios a revisión.

## Preparar el entorno

Consulta el [README](README.md), los [requisitos](02-TRD.md) y el [estado](docs/PROJECT-STATUS.md). Se requiere Node.js 22.13 o superior, npm y PostgreSQL. Instala las dependencias de raíz, servidor y cliente con `npm ci` en cada carpeta. Usa los archivos `.env.example` como plantilla y configura valores propios sin versionarlos.

El código permanece en `hostal-cofre/` por compatibilidad. La marca pública es Coffee TH; consulta la [guía de identidad](docs/BRAND.md) antes de modificar nombres técnicos.

## Trabajar con datos

No utilices una base operativa para desarrollo o pruebas. El servidor de pruebas debe estar aislado: la batería del backend crea o migra `hostal_cofee_test` en la instancia configurada. El nombre de base por sí solo no aísla el servidor PostgreSQL.

Las pruebas HTTP y de navegador crean datos ficticios y requieren otra instancia con la marca de ensayo. Sigue la [guía E2E](e2e/README.md). No publiques datos de clientes, archivos `.env`, respaldos ni credenciales en código, capturas o registros.

## Cambios de código

- Mantén TypeScript y los patrones existentes.
- Valida entradas y permisos en el servidor.
- Usa los cálculos monetarios y transacciones existentes para importes y cobros.
- Conserva compatibilidad de sesiones, carrito y reintentos.
- Añade migraciones revisables cuando cambie el esquema; no alteres datos históricos para hacer pasar pruebas.
- Actualiza documentación cuando cambie el comportamiento o la configuración.
- Incluye pruebas útiles para cambios de lógica y ejecuta las comprobaciones correspondientes.

## Comprobaciones

Desde la raíz:

```powershell
npm run lint
npm run build
npm run test:client
```

Con PostgreSQL de pruebas aislado y el entorno configurado:

```powershell
npm run test
npm run test:coverage
```

Para verificar estilo, ejecuta `npm run format:check` en servidor y cliente. Las instrucciones de navegador y seguridad HTTP están en la [guía E2E](e2e/README.md). La auditoría de dependencias se ejecuta con `npm run audit` y requiere acceso al registro.

No reduzcas los umbrales existentes para ocultar fallos. Distingue resultados actuales de evidencia histórica y registra cualquier comprobación no ejecutada.

## Revisión del cambio

Describe el problema, el comportamiento final, cómo se verificó y sus límites. Identifica migraciones, variables nuevas y requisitos de instalación. No incluyas secretos ni datos reales en una incidencia o solicitud de revisión. No ejecutes despliegues o migraciones operativas como parte de pruebas locales.

## Seguridad y documentación

Reporta vulnerabilidades mediante el canal privado que confirme el mantenedor. El contacto de seguridad está pendiente de confirmación; no uses direcciones de ejemplo. Consulta [SECURITY.md](SECURITY.md).

El [centro de documentación](docs/README.md) reúne las guías vigentes. La licencia y las condiciones de titularidad se mantienen; esta revisión actualiza la guía técnica.
