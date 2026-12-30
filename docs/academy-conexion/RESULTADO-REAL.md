# Resultado de la prueba real CRM–Moodle

23 de noviembre de 2026. Ambiente: VPS Hostinger, stack de desarrollo `qh-dev`.
La conexión mínima de servidor está demostrada. No es una aprobación de producción ni una prueba de inicio de sesión único.

## Resultado verificable

| Prueba | Resultado observado |
|---|---|
| Adaptador existente del CRM contra Moodle real | Conexión autenticada; Moodle 4.5.15 (Build: 20261005); un curso recuperado |
| Identidad QA | CRM `1000015` → Moodle `4`; `idnumber=CRM-USER-1000015` |
| Persistencia | Una referencia `external_refs`, `system=moodle`, `external_id=4`, versión 3; releída desde otro proceso |
| Repetición | Dos ejecuciones secuenciales del caso de uso de matrícula conservaron el mismo ID Moodle; una cuenta por correo QA |
| Matrícula | Curso existente `3`, código `QHA-IND-PC`; aparece una vez entre los cursos del usuario |
| Evidencia | Recuperada usando explícitamente Moodle `4`; progreso 0 %, completado falso |
| Token inválido | Rechazado: salud no disponible; no se alteró el token runtime |
| Autorización | Caso de uso rechaza matrícula por broker; `/api/academy/cursos` sin sesión devuelve 401 |
| Servicios al terminar | App, Auth y proxy encendidos; Moodle y BD saludables; sin reiniciar el stack |

La referencia anterior del broker QA apuntaba a Moodle `8`, inexistente tanto por ID como por correo. Se respaldó antes de ejecutar la resincronización. Se creó únicamente la cuenta Moodle QA necesaria y se reutilizó el curso existente. La cuenta y matrícula se conservaron para revisión; no se modificaron contenidos ni se aprobaron constancias.

La matrícula se ejecutó mediante `matricularUsuariosAdminAcademy`, `repositorioAcademy`, Drizzle y `MoodleAdaptador` del servidor desplegado, dentro de transacciones CRM. El actor correspondía al administrador QA existente, verificado en BD. Esto comprueba lógica de aplicación y persistencia real; no sustituye autenticación, navegación UI ni prueba completa de RBAC con sesión de broker.

## Fallo y corrección aprobada

Había dos obstáculos simultáneos:

1. Caddy enviaba `Host: localhost:9330` pero no el puerto reenviado. Nginx recibía el puerto 8080 y Moodle redirigía REST con HTTP 303 a su URL canónica. No devolvía el JSON esperado.
2. El token admitía `172.16.1.0/24`, pero el registro de usuario autorizado del servicio solo admitía `127.0.0.1`. Moodle veía como origen al proxy `172.16.1.3` y rechazaba la llamada.

El usuario aprobó expresamente corregir el puerto y limitar token y cuenta técnica a `172.16.1.3`, con respaldo y recarga exclusiva del proxy. Se aplicó:

- `/opt/qh-dev/Caddyfile`: `header_up X-Forwarded-Port 9330` en el proxy Moodle. Copia equivalente preparada en `ops/vps-dev/Caddyfile` de esta rama.
- `external_tokens`, registro 1, y registro asociado de `external_services_users`: `iprestriction=172.16.1.3`, mediante API de BD de Moodle y transacción.
- Validación de Caddy y señal SIGUSR1 al proceso existente (Caddy 2.11.6). No se rotó el token ni se ampliaron funciones del servicio.

No se desplegó el parche TypeScript de la rama privada. La conexión real descrita usa el código que ya estaba en la VPS. Los ajustes de salud/identidad preparados localmente requieren revisión antes de integrar.

## Respaldo y evidencia

Directorio privado del servidor: `/opt/qh-dev/backups/academy-20261123-r2y3n5j1`.

- `Caddyfile.before`: configuración anterior.
- `moodle-access.before.json`: IDs y restricciones anteriores; no contiene el secreto del token.
- `crm-qa-link.before.json`: referencia anterior de la cuenta QA.
- `caddy-validation.log`: validación antes de recargar.
- `qa-result.json`, `qa-negative.json`: resultados reales de las aserciones.
- `moodle-nginx.observed.conf`: copia conservada de la configuración Nginx ya existente, no modificada por esta reparación.

El directorio es privado; los respaldos de configuración/acceso tienen permisos restringidos. No se copiaron credenciales a Git, al chat ni al equipo local. La captura `prueba-real-vps.jpg` muestra los resultados y el estado final; no muestra secretos.

### Reversión controlada

No se ejecutó rollback porque las pruebas pasaron. Para revertir, desde el mismo ambiente y previa comprobación de que no hubo cambios posteriores:

1. Comparar Caddy actual con el respaldo; restaurar `Caddyfile.before` sobre el archivo existente, validar y recargar el proxy. El archivo está montado en el contenedor: conservar el destino y comprobar que este ve la restauración antes de recargar.
2. Con Moodle CLI, restaurar las restricciones desde los registros respaldados, verificando sus IDs y valores actuales dentro de una transacción. No copiar ni reemplazar el valor del token.
3. Verificar salud de CRM/Moodle. La configuración anterior tenía la conexión rota: recuperarla implica volver a ese estado.
4. No restaurar ciegamente la referencia QA a `8`: corresponde a una cuenta ausente. La cuenta QA nueva y su matrícula son datos persistentes separados; si se decide retirarlas, revisar su estado y usar las herramientas de Moodle, sin eliminar usuarios reales.

## Límites y bases para el despliegue definitivo

| Prioridad | Trabajo concreto | Criterio de aprobación |
|---|---|---|
| 1 | Persistir configuración Nginx del Moodle actual | El contenedor tiene `/etc/nginx/nginx.conf` modificado y sin volumen para ese archivo. Guardar configuración reproducible en la entrega y probar recreación en un entorno aislado; el respaldo remoto por sí solo no lo automatiza. |
| 1 | Estabilizar la IP del proxy | Red actual `172.16.1.0/24`; `IPAMConfig` del proxy sin IP fija. Evitar que una recreación cambie el origen `172.16.1.3` y rompa las restricciones; definir asignación estable y volver a probar sin ensanchar el token. |
| 1 | Revisar e integrar el parche aislado | Otro proveedor revisa identidad y salud; realizar los controles del proyecto, build en ambiente permitido e integración autorizada. Sin commit/push/merge realizados aquí. |
| 2 | Decidir URL de acceso del broker | `wwwroot`, `MOODLE_URL`, proxy y enlaces coherentes con una URL HTTPS accesible. Actualmente los enlaces usan `localhost:9330`, válido para el stack/túnel, no para un broker remoto. |
| 2 | Definir acceso humano y probar UI | Elegir login Moodle/recuperación o identidad compartida; probar administrador y broker QA. El alta actual genera contraseña aleatoria y no la entrega. API vinculada no significa SSO. |
| 2 | Confirmar funciones requeridas para categorías | `core_course_get_categories` no está en el servicio y devuelve `accessexception`. El adaptador absorbe ese error como `[]`; no se acreditó catálogo de categorías vacío. Habilitar solo si el siguiente alcance necesita esa lectura; repetir el smoke estricto después. |
| 3 | Verificar consistencia ante interrupciones/concurrencia | Probar reintentos y fallo parcial entre alta/matrícula Moodle y commit CRM en entorno aislado. Dos ejecuciones secuenciales correctas no prueban atomicidad distribuida. |
| 3 | Comprobar notas/finalización cuando haya contenido de prueba | Confirmar cron y valores reales con una actividad mínima solo cuando se autorice esa etapa. Esta prueba no demuestra calificación ni finalización de un cuestionario. |

Estos puntos no impidieron la prueba mínima en el stack actual. Impiden prometer que una recreación, el acceso remoto del broker o la integración completa ya están resueltos. No se cambió la red ni se recrearon contenedores compartidos para probarlos.

## Repetición sin exponer secretos

Ejecutar desde el contenedor app/red autorizada usando `moodleConfig()` y la credencial runtime; nunca pasar el token por argumentos, URL ni copiarlo al informe. Comprobar salud, curso `3`, usuario Moodle `4`, matrícula y referencia CRM `1000015`. Para lecturas, puede usarse el smoke del repositorio en una entrega revisada, teniendo en cuenta que hoy falla su paso de categorías por el permiso ausente. No modificar el servicio para fabricar un resultado verde.

Antes de repetir escrituras, verificar que los IDs/correos siguen perteneciendo a QA. Usar el caso de uso existente con modo `persona`, solo ese broker y rol `student`; comprobar que las dos ejecuciones conservan el mismo vínculo y que Moodle devuelve una única cuenta por correo. Conservar las aserciones/resultados como evidencia, sin contraseñas.

## Validación local de la propuesta

22 pruebas iniciales de Academy y 15 casos nuevos del adaptador. Suite completa: 1308 aprobados, 2 omitidos, cero fallos. Typecheck sin errores; lint sin errores y 17 advertencias ajenas al cambio. `spec:check` falla por documentación histórica incompleta G20–G22. Logs en este directorio. No se ejecutaron build/dev ni revisión independiente; no hay aprobación de integración.

## Qué no hace falta construir

Otro LMS, motor de cuestionarios, cálculo propio de notas, cursos definitivos, segmentación completa, nuevas reglas de puntos/comisiones ni reinstalar Moodle. Se conserva la responsabilidad académica en Moodle y la identidad comercial/vínculo en el CRM.

## Revisión técnica de seguridad del cambio

Sin tablas, rutas, migraciones, permisos nuevos de aplicación ni variables de entorno nuevas. El token sigue exclusivamente en servidor y se transmite por POST. El parche evita declarar conexión sin autenticar, consulta evidencia solo con ID Moodle explícito y rechaza contradicciones de identidad también cuando coincida el correo. El último caso reprodujo un fallo antes de corregirlo; la suite completa posterior pasó. La restricción runtime se redujo a una IP y no se cambió el secreto.

Riesgo operativo abierto: `ops/vps-dev/Caddyfile` conserva el puerto corregido, pero no hace persistente por sí mismo la configuración Nginx externa al volumen ni fija la IP Docker. No recrear el stack basándose solo en ese parche. Categorías, concurrencia, UI y acceso humano tienen los límites descritos arriba. Esta revisión propia no sustituye al revisor independiente exigido por el repositorio.
