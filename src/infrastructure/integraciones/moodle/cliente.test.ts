import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { test } from "node:test";
import { MoodleAdaptador } from "./cliente.ts";

// Contrato HTTP del adaptador real; este servidor NO es una instancia de Moodle.
async function servidor(
  responder: (params: URLSearchParams) => unknown,
  ejecutar: (url: string, llamadas: URLSearchParams[]) => Promise<void>,
) {
  const llamadas: URLSearchParams[] = [];
  const server = createServer(async (req, res) => {
    if (req.method === "GET" && req.url === "/") {
      res.end("Web accesible, sin autenticar Web Services");
      return;
    }
    let texto = "";
    for await (const chunk of req) texto += chunk;
    assert.equal(req.url, "/webservice/rest/server.php");
    assert.equal(req.method, "POST");
    const params = new URLSearchParams(texto);
    llamadas.push(params);
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(responder(params)));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  try {
    await ejecutar(`http://127.0.0.1:${address.port}`, llamadas);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close((e) => e ? reject(e) : resolve()));
  }
}

const usuario = { localUserId: 41, email: "qa@example.invalid", fullName: "Prueba Academy", roleSlug: "broker" };
const token = "credencial-sintetica-solo-test";

test("Moodle: salud autentica por POST y no filtra el token en el resultado", async () => {
  await servidor(() => ({ userid: 7, sitename: "Academy QA", release: "4.5.15" }), async (url, llamadas) => {
    const salud = await new MoodleAdaptador({ url, token }).comprobarSalud();
    assert.equal(salud.disponible, true);
    assert.equal(llamadas[0]?.get("wsfunction"), "core_webservice_get_site_info");
    assert.equal(llamadas[0]?.get("wstoken"), token);
    assert.equal(JSON.stringify(salud).includes(token), false);
  });
});

test("Moodle: sin token no declara conexión autenticada aunque haya una web accesible", async () => {
  await servidor(() => ({}), async (url, llamadas) => {
    const salud = await new MoodleAdaptador({ url, token: null }).comprobarSalud();
    assert.equal(salud.disponible, false);
    assert.match(salud.mensaje || "", /token|credencial/i);
    assert.equal(llamadas.length, 0);
  });
});

test("Moodle: un JSON ajeno al contrato no acredita conexión", async () => {
  await servidor(() => ({}), async (url) => {
    assert.equal((await new MoodleAdaptador({ url, token }).comprobarSalud()).disponible, false);
  });
});

test("Moodle: token rechazado falla cerrado y no muestra la respuesta sensible", async () => {
  await servidor(() => ({ exception: "error", errorcode: "invalidtoken", message: token }), async (url) => {
    const salud = await new MoodleAdaptador({ url, token }).comprobarSalud();
    assert.equal(salud.disponible, false);
    assert.equal(JSON.stringify(salud).includes(token), false);
  });
});

test("Moodle: HTTP 502 y respuesta no JSON no acreditan conexión", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch");
  for (const response of [new Response("No disponible", { status: 502 }), new Response("<html>Login</html>")]) {
    fetchMock.mock.mockImplementationOnce(async () => response);
    assert.equal((await new MoodleAdaptador({ url: "http://127.0.0.1:9330", token }).comprobarSalud()).disponible, false);
  }
});

test("Moodle: timeout aborta la consulta sin convertirla en éxito", async (t) => {
  t.mock.method(globalThis, "fetch", async (_url: unknown, init: RequestInit) => {
    await new Promise((_, reject) => init.signal?.addEventListener("abort", () => reject(new Error("Abortado")), { once: true }));
    throw new Error("Inalcanzable");
  });
  assert.equal((await new MoodleAdaptador({ url: "http://127.0.0.1:9330", token }).comprobarSalud()).disponible, false);
});

test("Moodle: caída de red no genera éxito ni evidencia", async () => {
  const lms = new MoodleAdaptador({ url: "http://127.0.0.1:0", token });
  assert.equal((await lms.comprobarSalud()).disponible, false);
  assert.equal(await lms.obtenerEvidencia(41, 9, 7), null);
});

test("Moodle: reconoce cuenta existente por email y repetir no crea usuarios", async () => {
  await servidor((p) => {
    assert.equal(p.get("wsfunction"), "core_user_get_users_by_field");
    assert.equal(p.get("field"), "email");
    return [{ id: 7, email: usuario.email }];
  }, async (url, llamadas) => {
    const lms = new MoodleAdaptador({ url, token });
    assert.deepEqual(await lms.asegurarUsuario(usuario), { moodleUserId: 7 });
    assert.deepEqual(await lms.asegurarUsuario(usuario), { moodleUserId: 7 });
    assert.equal(llamadas.length, 2);
  });
});

test("Moodle: crea una cuenta ausente una vez y la reconoce en la repetición", async () => {
  let creado = false;
  let altas = 0;
  await servidor((p) => {
    if (p.get("wsfunction") === "core_user_create_users") {
      altas++;
      creado = true;
      assert.equal(p.get("users[0][idnumber]"), "CRM-USER-41");
      assert.equal(p.get("users[0][email]"), usuario.email);
      return [{ id: 7 }];
    }
    return creado ? [{ id: 7, email: usuario.email }] : [];
  }, async (url) => {
    const lms = new MoodleAdaptador({ url, token });
    assert.deepEqual(await lms.asegurarUsuario(usuario), { moodleUserId: 7 });
    assert.deepEqual(await lms.asegurarUsuario(usuario), { moodleUserId: 7 });
    assert.equal(altas, 1);
  });
});

test("Moodle: ID externo de otra persona no se acepta como vínculo", async () => {
  await servidor(() => [{ id: 7, email: "otra@example.invalid", idnumber: "CRM-USER-99" }], async (url) => {
    await assert.rejects(new MoodleAdaptador({ url, token }).asegurarUsuario({ ...usuario, externalIdActual: "7" }), /identidad|v[ií]nculo/i);
  });
});

test("Moodle: email coincidente con identificador estable de otra persona falla cerrado", async () => {
  await servidor(() => [{ id: 7, email: usuario.email, idnumber: "CRM-USER-99" }], async (url, llamadas) => {
    await assert.rejects(new MoodleAdaptador({ url, token }).asegurarUsuario(usuario), /identidad|v[ií]nculo/i);
    assert.equal(llamadas.length, 1);
    assert.equal(llamadas[0]?.get("field"), "email");
  });
});

test("Moodle: vínculo estable reconoce a la misma persona tras cambiar el email", async () => {
  await servidor(() => [{ id: 7, email: "anterior@example.invalid", idnumber: "CRM-USER-41" }], async (url) => {
    assert.deepEqual(await new MoodleAdaptador({ url, token }).asegurarUsuario({ ...usuario, externalIdActual: "7" }), { moodleUserId: 7 });
  });
});

test("Moodle: username ocupado por otra persona no permite una vinculación silenciosa", async () => {
  await servidor((p) => p.get("field") === "username" ? [{ id: 7, email: "otra@example.invalid" }] : [], async (url) => {
    await assert.rejects(new MoodleAdaptador({ url, token }).asegurarUsuario(usuario), /identidad|v[ií]nculo/i);
  });
});

test("Moodle: sin vínculo explícito no consulta usando el ID local del CRM", async () => {
  await servidor((p) => {
    if (p.get("wsfunction") === "core_webservice_get_site_info") return { userid: 7 };
    if (p.get("wsfunction") === "core_course_get_courses_by_field") return { courses: [{ id: 9, shortname: "QA" }] };
    return {};
  }, async (url, llamadas) => {
    assert.equal(await new MoodleAdaptador({ url, token }).obtenerEvidencia(41, 9), null);
    assert.equal(llamadas.length, 0);
  });
});

test("Moodle: cursos matriculados se consultan con el ID LMS correcto", async () => {
  await servidor((p) => {
    if (p.get("wsfunction") === "core_course_get_categories") return [];
    assert.equal(p.get("wsfunction"), "core_enrol_get_users_courses");
    assert.equal(p.get("userid"), "7");
    return [{ id: 9, shortname: "QA", fullname: "Curso QA" }];
  }, async (url) => {
    const cursos = await new MoodleAdaptador({ url, token }).listarCursosUsuario(7);
    assert.equal(cursos.length, 1);
    assert.equal(cursos[0]?.id, 9);
  });
});
