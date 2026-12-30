/** Solo lectura. Cargar configuración con node --env-file=.env.agent.local. Nunca imprime credenciales ni datos personales. */
import { parseArgs } from "node:util";
import { moodleConfig } from "../src/infrastructure/env.ts";
import { MoodleAdaptador } from "../src/infrastructure/integraciones/moodle/cliente.ts";

const { values } = parseArgs({ options: { "user-id": { type: "string" } } });
const config = moodleConfig();
const lms = new MoodleAdaptador(config);
const userId = values["user-id"] === undefined ? null : Number(values["user-id"]);

async function leerWs(wsfunction, params = {}) {
  const body = new URLSearchParams({ wstoken: config.token, wsfunction, moodlewsrestformat: "json", ...params });
  const response = await fetch(`${config.url.replace(/\/+$/, "")}/webservice/rest/server.php`, {
    method: "POST", body, signal: AbortSignal.timeout(5000), redirect: "error",
  });
  if (!response.ok) throw new Error("HTTP");
  const data = await response.json();
  if (!data || typeof data !== "object" || "exception" in data) throw new Error("WS");
  return data;
}

try {
  if (userId !== null && (!Number.isSafeInteger(userId) || userId <= 0)) throw new Error("ID inválido");
  const salud = await lms.comprobarSalud();
  if (!salud.disponible) {
    console.log(JSON.stringify({ resultado: "BLOQUEADO", credencialConfigurada: Boolean(config.token), conexionAutenticada: false, escrituras: 0 }));
    process.exitCode = 2;
  } else {
    // Validar respuestas directas: las listas vacías del adaptador también pueden ocultar un fallo del proveedor.
    const cursos = await leerWs("core_course_get_courses");
    const categorias = await leerWs("core_course_get_categories");
    if (!Array.isArray(cursos) || !Array.isArray(categorias)) throw new Error("Formato inválido");
    const cursosAdaptador = await lms.listarCursos();
    let usuarioReconocido = false;
    let matriculasLeidas = false;
    let matriculas = null;
    if (userId !== null) {
      const usuarios = await leerWs("core_user_get_users_by_field", { field: "id", "values[0]": String(userId) });
      usuarioReconocido = Array.isArray(usuarios) && usuarios.some((u) => u.id === userId);
      if (!usuarioReconocido) throw new Error("Usuario ausente");
      const cursosUsuario = await leerWs("core_enrol_get_users_courses", { userid: String(userId) });
      if (!Array.isArray(cursosUsuario)) throw new Error("Formato inválido");
      matriculasLeidas = true;
      matriculas = cursosUsuario.length;
    }
    console.log(JSON.stringify({
      resultado: "LECTURA_VERIFICADA", conexionAutenticada: true,
      cursosVisiblesAdaptador: cursosAdaptador.length, categorias: categorias.length,
      usuarioReconocido, matriculasLeidas, matriculas,
      vinculoPersistidoCrm: "NO_VERIFICADO_POR_ESTE_SCRIPT", escrituras: 0,
    }));
  }
} catch {
  console.log(JSON.stringify({ resultado: "FALLO", motivo: "Revisar conectividad, permisos, formato e identidad QA; no se muestran respuestas sensibles.", escrituras: 0 }));
  process.exitCode = 1;
}
