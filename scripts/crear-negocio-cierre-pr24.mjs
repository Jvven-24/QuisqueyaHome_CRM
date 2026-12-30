process.loadEnvFile(".env");
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL, { prepare: false });

const [broker] = await sql`
  select id from users where email = 'broker.prueba@quisqueyahome.do'
`;
const [admin] = await sql`
  select id from users where email = 'admin.prueba@quisqueyahome.do'
`;
const [source] = await sql`
  select id from lead_sources where slug = 'youtube' limit 1
`;

await sql`
  insert into broker_profiles (user_id, specialty, handles_rentals, annual_sales_cents, monthly_target_deals)
  values (${broker.id}, 'Punta Cana', true, 999999999, 0)
  on conflict (user_id) do update
  set annual_sales_cents = 999999999,
      specialty = 'Punta Cana',
      handles_rentals = true
`;

const [project] = await sql`
  insert into projects (name, slug, zone, operation_type, currency, internal_price_cents, broker_id, created_by, updated_by)
  values ('Proyecto Verificacion PR24', 'proyecto-verificacion-pr24', 'Punta Cana', 'sale', 'USD', 25000000, ${broker.id}, ${admin.id}, ${admin.id})
  on conflict (slug) where deleted_at is null do update
  set name = excluded.name
  returning id
`;

const [unit] = await sql`
  insert into units (project_id, code, operation_type, currency, real_price_cents, status, broker_id, created_by, updated_by)
  values (${project.id}, 'A-101', 'sale', 'USD', 25000000, 'available', ${broker.id}, ${admin.id}, ${admin.id})
  on conflict (project_id, code) where deleted_at is null do update
  set status = 'available',
      real_price_cents = excluded.real_price_cents
  returning id
`;

const [contact] = await sql`
  insert into contacts (full_name, phone, phone_display, email, source_id, broker_id, created_by, updated_by)
  values ('Contacto Cierre PR24', '+18095559999', '8095559999', 'cierre.pr24@example.com', ${source?.id ?? null}, ${broker.id}, ${admin.id}, ${admin.id})
  returning id
`;

const [deal] = await sql`
  insert into deals (
    contact_id, title, stage_id, source_id, broker_id, operation_type, currency,
    amount_cents, probability, commission_basis_points, expected_close_date,
    stage_changed_at, created_by, updated_by
  )
  values (
    ${contact.id}, 'Cierre PR24', 5, ${source?.id ?? null}, ${broker.id}, 'sale', 'USD',
    25000000, 80, 450, '2026-09-30',
    now(), ${admin.id}, ${admin.id}
  )
  returning id
`;

await sql`
  insert into deal_properties (deal_id, project_id, unit_id, is_primary, created_by)
  values (${deal.id}, ${project.id}, ${unit.id}, true, ${admin.id})
`;

console.log(JSON.stringify({ dealId: deal.id, brokerId: broker.id, projectId: project.id, unitId: unit.id }));
await sql.end();
