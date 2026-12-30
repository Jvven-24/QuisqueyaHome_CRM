# Metas de conexión CRM–Moodle

Fecha de inicio: 2026-11-22 (America/La_Paz).
Objetivo: demostrar una integración mínima y segura usando la lógica académica de Moodle.
Rama local: `codex/academy-moodle-conexion`, basada en `orq/wilber-final-dev`.

Estados: pendiente, en curso, cumplida, bloqueada por acceso. Una prueba simulada no cierra una meta de conexión real.

Estado global al 23 de noviembre: PRUEBA MÍNIMA REAL COMPLETADA. Hostinger permitió usar el entorno y la credencial existentes. Conexión, vínculo QA persistido, matrícula repetida y lectura académica reales verificados. El parche permanece aislado, sin publicar. La revisión independiente y las condiciones del despliegue definitivo se detallan en `RESULTADO-REAL.md`.

| ID | Meta específica | Estado actual | Criterio de cierre y evidencia |
|---|---|---|---|
| G01 | Aislar el trabajo y verificar la base del repositorio | Cumplida | Worktree separado creado; fetch exitoso; base remota identificada; sin cambios en el checkout original. |
| G02 | Reconciliar documentación de Academy, infraestructura y decisiones | Cumplida | Central correcta y apartado Academy de Specs revisados. Fuentes y cronología local→VPS registradas en README. |
| G03 | Identificar el recorrido completo de conexión existente | Cumplida | Localizados configuración, adaptador REST, puerto de aprendizaje, comandos de matrícula y persistencia de vínculos. |
| G04 | Localizar y validar el acceso autorizado al ambiente de prueba | Cumplida | Consola de Hostinger del usuario; stack `qh-dev` y token runtime reutilizados sin extraer secretos. |
| G05 | Ejecutar la línea base de pruebas existentes de Academy | Cumplida | 22 pruebas seleccionadas aprobadas, 0 fallos. Cubren aplicación/dominio con dobles; no demuestran Moodle real. |
| G06 | Demostrar conexión REST autenticada con Moodle real | Cumplida | Adaptador reconoce Moodle 4.5.15 y un curso real; restricciones y funciones inspeccionadas. Categorías no permitidas, documentado. |
| G07 | Demostrar reconocimiento y vinculación de un usuario de prueba | Cumplida | CRM 1000015 → Moodle 4; referencia anterior 8 obsoleta respaldada. Una cuenta por correo, `idnumber` correcto; matrícula repetida conserva identidad; vínculo leído desde proceso nuevo. |
| G08 | Demostrar consulta académica de la identidad vinculada | Cumplida | Curso existente 3 (`QHA-IND-PC`), matrícula real y evidencia recuperada con ID Moodle explícito; progreso 0 %, completado falso. |
| G09 | Probar fallos y límites del adaptador REST | Cumplida para contrato local | 15 pruebas del adaptador: falta/rechazo de token, caída/timeout, HTTP/JSON inválido, reconocimiento repetido y conflictos de identidad. No acredita Moodle real. |
| G10 | Corregir únicamente defectos que impidan una conexión fiable | Construida y autoverificada | Parche local de salud/identidad y cabecera Caddy. Reparación runtime aprobada: puerto y restricciones IP, con respaldo. Revisión independiente pendiente antes de integrar código. |
| G11 | Verificar compatibilidad y seguridad de la entrega aislada | Prueba técnica completada; aprobación pendiente | Suite: 1308 aprobados, 2 omitidos; tipos y lint sin errores. Token inválido rechazado, API sin sesión 401, broker no puede matricular y persistencia real comprobada. spec:check histórico falla; build/UI/revisión independiente no realizados. |
| G12 | Entregar documentación y resultado verificable al usuario | Cumplida | Informe real, captura, respaldo remoto, resultados, rollback y plan concreto para despliegue definitivo registrados. |

## Fuera de este bloque

Segmentación definitiva, autoría de cursos, cuestionarios de producción, reglas nuevas de puntos o comisiones y rediseño de Academy.

## Secuencia

G01 → G02/G03 → G04 → G06 → G07 → G08 → G11 → G12.
G05 y G09 se ejecutan sin acceso remoto. G10 depende de defectos demostrados y alimenta G09/G11.

## Fuentes ya localizadas

- Drive central: https://drive.google.com/drive/folders/16LGfWveOKvE2xxCazeecmoLbl1aDIYkD
- Specs de módulos: https://docs.google.com/document/d/13Gc3K6w-uXysv-S164mRpByiVNieLRmCTatiCVpwOuQ/edit
- Infraestructura: https://drive.google.com/drive/folders/1DZT8eRuJFc98MjxT8isAtlsu9_qYPpGj
- Repositorio: `docs/modulos/academy.md`, `docs/INDICE.md`, `docs/R_RELEVO.md`, `ops/vps-dev/README.md`.
- Código: `src/infrastructure/integraciones/moodle/cliente.ts`, `src/application/academy/`, `src/application/aprendizaje/puertos.ts`.
