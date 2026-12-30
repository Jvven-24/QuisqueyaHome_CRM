# Conexión mínima de Academy con Moodle

Estado al 23 de noviembre de 2026: conexión autenticada, vínculo persistido y matrícula real repetida sin duplicados verificados en la VPS `qh-dev`. [Resultados reales, respaldo y pendientes](RESULTADO-REAL.md). La prueba mínima está conseguida; la publicación para brokers y la integración del parche siguen pendientes.

## Qué se reutiliza

El CRM ya implementa un puerto de aprendizaje y un adaptador Moodle REST. No hace falta otro LMS ni replicar cursos, cuestionarios o calificaciones. `docs/modulos/academy.md` coincide con el apartado Academy de las Specs de los 22 módulos en Drive.

Moodle gobierna cuentas LMS, cursos, matrículas, notas y finalización. El CRM conserva su identidad comercial y el vínculo `external_refs` con `system='moodle'`, y presenta la información académica. La aprobación de constancias es un flujo posterior del CRM, fuera de esta prueba mínima.

## Fuentes y jerarquía

1. [Drive Central del CRM](https://drive.google.com/drive/folders/16LGfWveOKvE2xxCazeecmoLbl1aDIYkD).
2. [Specs de los 22 módulos](https://docs.google.com/document/d/13Gc3K6w-uXysv-S164mRpByiVNieLRmCTatiCVpwOuQ/edit), apartado Academy, consultado mediante Google Docs.
3. [Infraestructura en Drive](https://drive.google.com/drive/folders/1DZT8eRuJFc98MjxT8isAtlsu9_qYPpGj), inventario del 27 de octubre: Moodle en el stack `qh-dev` de la VPS. Es evidencia histórica, no salud actual.
4. `ops/vps-dev/README.md`, decisión del 18 de octubre: Moodle y lo pesado pasan a la VPS. Sustituye la decisión anterior de instalación nativa local.
5. `docs/R_RELEVO.md`, consolidación del 5 de noviembre: la base usada es `orq/wilber-final-dev`.
6. [Web Services Moodle 4.5](https://docs.moodle.org/405/en/Using_web_services), [configuración de URL canónica](https://docs.moodle.org/405/en/Configuration_file), [cron](https://docs.moodle.org/405/en/Cron).

## Qué quedó probado en este equipo

| Verificación | Resultado | Límite |
|---|---|---|
| Rama/worktree aislado | Creado desde la rama consolidada de Wilber | Sin push, merge ni deploy |
| Línea base Academy | 22 pruebas aprobadas | Aplicación y dominio con dobles |
| Contrato del adaptador real | 15 pruebas nuevas con HTTP local y dobles de fallo | Servidor simulado, no Moodle |
| Suite completa | 1310 casos: 1308 aprobados, 2 omitidos, 0 fallos | No sustituye E2E con BD/LMS reales |
| TypeScript | Sin errores | Ver `typecheck.log` |
| Lint | 0 errores, 17 advertencias en archivos ajenos al cambio | Ver `lint.log` |
| Validador de fichas | Falla por campos/secciones incompletos de G20, G21 y G22 | Fichas históricas sin cambios en esta rama; ver `spec-check.log` |
| Smoke de solo lectura | Autoverificado con servidor HTTP simulado | No crea cuentas ni matrículas |
| Smoke sin configuración real | BLOQUEADO, código de salida 2 | Token ausente; no es un éxito de conexión |
| Acceso SSH documentado | Alias `hostinger` no resuelve aquí | Acceso posterior realizado por consola web de Hostinger autorizada |
| Moodle local | Sin listener observado en 9330 | No prueba si Moodle remoto está encendido |
| CRM publicado | `/api/health` HTTP 200, `ok=true`; `/login` HTTP 200 | Prueba la app/BD del CRM, no la conexión con Moodle |

Logs: `pruebas-completas.log`, `typecheck.log`, `lint.log`, `spec-check.log`. El runner incluye automáticamente el nuevo `cliente.test.ts`.

## Defectos corregidos en la rama aislada

1. Una web accesible sin token podía aparecer como LMS disponible. Ahora la salud exige Web Services autenticado.
2. Cualquier JSON sin excepción podía acreditar conexión. Ahora se exige el identificador válido de la cuenta técnica en la respuesta de información del sitio.
3. Un ID externo, correo o username coincidente podía vincular una cuenta de otra persona. Ahora se contrasta el identificador estable del CRM o, para cuentas sin ese identificador, el correo normalizado. Una contradicción falla cerrado.
4. Sin vínculo explícito se usaba el ID local como ID de Moodle para leer evidencia. Ahora la consulta devuelve `null` sin enviar esa petición.
5. El error de conexión decía siempre que fallaba localhost aunque la URL configurada fuese otra. Ahora informa el fallo sin filtrar respuesta remota ni secretos.

La comprobación de identidad depende de que la cuenta técnica pueda leer `email`/`idnumber`. Si el servicio omite ambos, no se asumirá identidad: revisar sus permisos. Un cambio legítimo de correo funciona si el identificador estable coincide.

## Configuración necesaria, sin reinventar la integración

### Acceso y dirección

- Confirmar acceso autorizado al ambiente de pruebas de la VPS y conservar el entorno existente.
- Verificar el contenedor de Moodle y su proxy sin reiniciarlos ni desplegar código por defecto.
- En desarrollo local, usar un túnel al puerto privado de Moodle. El repo documenta `npm run vps -- tunel`; necesita el alias SSH que falta en esta máquina.
- Para que un broker remoto abra Moodle, acordar una URL HTTPS accesible para servidor y navegador. No basta con que el backend alcance localhost: los enlaces del adaptador también usan `MOODLE_URL`.
- Alinear la URL del CRM con la URL canónica `wwwroot` de Moodle y el proxy. La configuración actual documenta localhost; hay que comprobarla antes de abrir acceso remoto.

### Servicio y credencial

- Habilitar Web Services y REST, usar una cuenta técnica y un servicio con funciones concretas.
- Reutilizar el token del stack si es válido. La documentación sitúa los secretos en `/opt/qh-dev/app.env`, `/opt/qh-dev/moodle.token` y `/opt/qh-dev/.env`, no en el repo.
- Respetar su restricción de IP/red: un token restringido a la red Docker puede ser rechazado desde un túnel aunque la página se abra. Preferir ejecutar la prueba en la red autorizada; no ampliar permisos indiscriminadamente.
- Configuración existente: `MOODLE_URL` y `MOODLE_TOKEN`, leída únicamente en `src/infrastructure/env.ts`. Guardar el secreto en un archivo local ignorado o en el gestor del servidor; no en informes, Git ni argumentos de terminal.
- Revisar cron de Moodle cuando se prueben finalización y notas, sin crear cron adicional hasta comprobar el existente.

### Funciones que usa el adaptador

Lectura/conexión:

```text
core_webservice_get_site_info
core_course_get_categories
core_course_get_courses
core_course_get_courses_by_field
core_user_get_users_by_field
core_enrol_get_users_courses
core_enrol_get_enrolled_users
core_completion_get_course_completion_status
core_completion_get_activities_completion_status
gradereport_user_get_grade_items
```

Escritura, solo para las acciones administrativas que se vayan a probar:

```text
core_user_create_users
enrol_manual_enrol_users
core_course_create_courses
```

No hace falta habilitar creación de cursos para la prueba mínima si ya existe uno técnico.

## Cómo repetir la prueba mínima real

Desde la raíz del worktree, con Node 22 y un archivo privado de configuración ya preparado:

```powershell
node --env-file=.env.agent.local scripts/academy-smoke.mjs
node --env-file=.env.agent.local scripts/academy-smoke.mjs --user-id ID_MOODLE_QA
```

El segundo argumento se sustituye por el ID positivo del usuario QA en Moodle, nunca por el ID local del CRM. El script es solo lectura. Verifica respuesta autenticada, catálogo/categorías, existencia de esa cuenta y lectura de sus matrículas. No demuestra por sí mismo persistencia del vínculo en la BD CRM.

- Salida `BLOQUEADO`, código 2: falta configuración o salud autenticada no verificada.
- Salida `FALLO`, código 1: error de lectura, permiso, formato o usuario inválido.
- Salida `LECTURA_VERIFICADA`: solo las lecturas solicitadas; consultar los campos `usuarioReconocido` y `matriculasLeidas`. Sin `--user-id`, ambos son falsos.
- `vinculoPersistidoCrm` siempre anuncia que ese aspecto no lo prueba el script.

Después, probar por el CRM con administrador QA:

1. Elegir un broker QA y verificar su cuenta actual antes de crear otra.
2. Matricular solo a esa persona en un curso técnico existente. El usuario autorizó crear cuenta QA si es necesario; no crear cursos de producción ni cuestionarios.
3. Verificar que se guardó el vínculo correcto y que sobrevive a recarga.
4. Repetir y confirmar ausencia de duplicados, también en Moodle.
5. Entrar como broker QA y consultar su matrícula; comprobar que no accede a la administración ni a datos de otro broker.
6. Probar fallo del LMS en un ambiente controlado, sin apagar el servicio compartido.
7. Registrar IDs de evidencia en un informe privado, decisiones y estado final de los datos QA.

## Bloqueo histórico y reanudación

Inicialmente faltaba el documento de accesos de Drive o un acceso equivalente configurado. Se revisaron la Central, Módulos, Infraestructura y Estado de Integraciones; allí no se encontró una credencial utilizable de Moodle/VPS. La búsqueda general de Drive no mostró esos documentos aunque los enlaces directos sí permiten leer varias fuentes. Se pidió al usuario el enlace exacto, sin solicitar contraseñas en el chat.

El bloqueo anterior quedó resuelto cuando el usuario abrió Hostinger. El 23 de noviembre se reutilizó el token del servidor sin copiarlo a este equipo. Con autorización explícita se corrigieron el puerto reenviado por Caddy y las restricciones de IP del token/cuenta técnica, con respaldo previo y recarga exclusiva del proxy. El adaptador desplegado conectó con Moodle 4.5.15. Se reparó solo el vínculo obsoleto de un broker QA, se repitió su matrícula y se leyó el vínculo desde un proceso nuevo. Detalle en `RESULTADO-REAL.md`.

## Qué falta y qué no hace falta todavía

Antes del despliegue definitivo: persistir la configuración Nginx observada, estabilizar la IP del proxy, decidir URL HTTPS y acceso del broker, revisar el parche con otro proveedor y probar la interfaz. El servicio actual no permite `core_course_get_categories`: el smoke estricto no pasaría esa lectura; no confundir el fallback vacío del adaptador con una consulta correcta. No se ampliaron funciones para cerrar esta prueba mínima.

No hacen falta cursos finales, segmentación definitiva, cuestionarios nuevos, puntos ni nuevas reglas de comisiones. Tampoco hay motivo para reinstalar Moodle sin comprobar primero la instancia existente.

Reconocer/vincular usuarios por API no equivale a inicio de sesión único. El alta existente genera contraseña aleatoria y no la entrega al usuario: probar el login exige una cuenta QA accesible o un mecanismo válido de recuperación/identidad. No se anuncia SSO ni acceso del broker como verificado.

La repetición secuencial real pasó. No se probaron matrículas concurrentes ni recuperación de fallos parciales entre Moodle y la transacción CRM; no se anuncian garantías distribuidas.

## Integración posterior

No se ejecutaron `dev`, `build`, migraciones ni despliegue de código. Sí se aplicó la corrección de configuración y acceso autorizada en la VPS; sin cambios de esquema, endpoints o interfaz. La revisión independiente exigida por el proyecto sigue pendiente; las comprobaciones de esta rama son autoverificación técnica, no aprobación externa. Entregar parche y evidencias para revisión antes de integrar.
