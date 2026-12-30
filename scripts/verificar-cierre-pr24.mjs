process.loadEnvFile(".env");
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL, { prepare: false });
const [row] = await sql`
  select
    d.id as deal_id,
    ps.name as stage,
    c.closed_date,
    c.sale_amount_cents,
    bp.annual_sales_cents,
    bp.level,
    u.status as unit_status,
    g.year,
    g.month,
    g.achieved_amount_cents
  from deals d
  join pipeline_stages ps on ps.id = d.stage_id
  left join commissions c on c.deal_id = d.id
  left join broker_profiles bp on bp.user_id = d.broker_id
  left join deal_properties dp on dp.deal_id = d.id and dp.is_primary
  left join units u on u.id = dp.unit_id
  left join goals g on g.broker_id = d.broker_id and g.year = 2026 and g.month = 9
  where d.id = 9
`;

console.log(JSON.stringify(row));
await sql.end();
