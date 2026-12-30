# Conexión mínima CRM–Moodle

estado: BUILT
nivel: L3
Fecha: 2026-11-22

## Alcance autorizado
Prueba aislada de conexión e identidad solicitada por el usuario. Reutilizar Moodle y el adaptador existente. No crear autoría, segmentación definitiva ni cuestionarios.

## Contrato
- Moodle gobierna cuentas LMS, matrículas y evidencia académica. El CRM guarda el vínculo explícito con su usuario.
- No interpretar una página HTTP accesible como una integración autenticada.
- No consultar evidencia usando el ID local del CRM como si fuera un ID de Moodle.
- Un vínculo o username existente con identidad distinta falla cerrado; no se reasigna silenciosamente.
- Token exclusivamente en servidor y POST; no exponerlo en URLs, informes ni errores.

## Superficie, estados y permisos
Sin cambios visuales ni responsive: las páginas existentes consumen `EstadoLms` y evidencia nullable. Conservar carga, vacío, error, sin permiso, sin conexión y éxito. Sin alterar los permisos de administración ni añadir endpoints.

## Datos, eventos y métricas
Sin migraciones ni cambios de esquema. Reutilizar `external_refs`. Sin eventos nuevos ni métricas de negocio nuevas. Registrar resultados de pruebas separados entre contrato local y servicio real.

## Archivos permitidos
- `src/infrastructure/integraciones/moodle/cliente.ts`
- `src/infrastructure/integraciones/moodle/cliente.test.ts`
- `scripts/academy-smoke.mjs`
- `ops/vps-dev/Caddyfile` (cabecera de puerto hacia Moodle; preparación local).
- `docs/academy-conexion/`
- Esta ficha y `TAREA.md`.

## Aceptación
1. Salud sin token no declara integración disponible, incluso ante HTTP 200.
2. Salud autenticada exige una respuesta de información del sitio válida; errores HTTP, WS, JSON o red fallan cerrado.
3. Reconocer un usuario existente y repetir la operación no crea duplicados.
4. ID externo/username con identidad contradictoria no vincula a otra persona.
5. Sin vínculo explícito no se consulta evidencia de un ID Moodle supuesto.
6. Cursos y evidencia usan la identidad vinculada; token no viaja en la URL.
7. Prueba real de solo lectura reutilizable, sin éxito ficticio cuando falte configuración.
8. Documentar los límites: no certificar conexión real sin acceso al Moodle del proyecto.

## Evidencia e impacto previo
GitNexus indexado en este worktree. Impacto upstream: comprobarSalud MEDIUM (consultas broker/admin, API cursos); asegurarUsuario LOW (matrículas); obtenerEvidencia LOW (consultas, solicitudes y progreso de curso). Sin impacto directo en módulos comerciales.

## Fuentes
`docs/modulos/academy.md`, `ops/vps-dev/README.md`, `docs/R_RELEVO.md`, Drive Central y su documento Specs de los 22 módulos.

## Publicación
Solo rama local aislada. Sin commit, push, merge, migraciones ni despliegue. Revisión independiente requerida antes de integrar; no se atribuye a una autoverificación.

## Resultado de construcción
Ficha creada en READY/L2 antes de editar código. 15 casos nuevos de contrato, suite completa sin fallos, tipos correctos, lint sin errores. Conexión al servicio real, identidad persistida y matrícula repetida verificadas el 23 de noviembre. No se eleva a VERIFIED/L4: falta revisión independiente y validación de integración/interfaz.

## Reanudación con Hostinger, 23 de noviembre
El usuario abrió el panel de la VPS y reactivó la meta. Consola web accesible; servicios `qh-dev` encendidos. El token del CRM existe en el servidor, pero el endpoint devuelve 303 por el puerto canónico. Nginx ya admite `X-Forwarded-Port`; el proxy Caddy no la envía. Una consulta diagnóstica con la cabecera correcta llega a REST y devuelve `accessexception`.

Restricciones constatadas, sin leer ni imprimir el secreto: token limitado a `172.16.1.0/24`, usuario autorizado del servicio limitado a `127.0.0.1`. El servicio está habilitado, la cuenta no está suspendida, REST y `core_webservice_get_site_info` están permitidos. Hay que alinear la restricción de acceso antes de demostrar conexión. La política de Computer Use exige confirmación al modificar acceso de seguridad; preparar el cambio y solicitarla antes de aplicar esa parte.

## Resultado real autorizado
El usuario confirmó «Sí, aplicar y continuar las pruebas». Se respaldaron Caddy y restricciones de acceso en `/opt/qh-dev/backups/academy-20261123-r2y3n5j1`. Se añadió la cabecera de puerto 9330 y se alinearon ambas restricciones a la IP interna del proxy, `172.16.1.3`, sin cambiar el token. Configuración validada y recargada con SIGUSR1, sin reiniciar el stack.

Adaptador desplegado: salud autenticada verdadera, Moodle 4.5.15, un curso. Caso de uso existente y repositorio Drizzle ejecutados contra servicios reales: broker QA CRM 1000015 vinculado a Moodle 4, matrícula repetida sin duplicación y evidencia 0 %/no completado. Vínculo releído desde proceso nuevo; token inválido rechazado; API sin sesión 401. La prueba de servidor no equivale a login UI/SSO. Informe y límites: `docs/academy-conexion/RESULTADO-REAL.md`.
