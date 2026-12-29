import { db } from "../server/db.js";

// Shows how well plans are read and whether people use them. Run it with: npm run stats
const client = await db();
const one = async (sql: string) => Number((await client.execute(sql)).rows[0].total);
console.log(`Projects: ${await one("SELECT COUNT(*) AS total FROM projects")}`);
console.log(`Agreed with a client: ${await one("SELECT COUNT(*) AS total FROM projects WHERE json_extract(data, '$.agreed.on') IS NOT NULL")}`);
console.log(`Shared with a client: ${await one("SELECT COUNT(*) AS total FROM projects WHERE share_token IS NOT NULL")}`);
console.log(`Test group sign-ups: ${await one("SELECT COUNT(*) AS total FROM testers")}`);
const { rows } = await client.execute("SELECT reader, COUNT(*) AS plans, SUM(read_steps) AS steps, SUM(kept) AS kept, SUM(edited) AS edited, SUM(removed) AS removed, SUM(added) AS added FROM plan_reads GROUP BY reader");
console.table(rows.map((row) => ({ reader: row.reader, plans: Number(row.plans), "steps read": Number(row.steps), "kept as read": `${Math.round((Number(row.kept) / Math.max(1, Number(row.steps))) * 100)}%`, edited: Number(row.edited), removed: Number(row.removed), "added by hand": Number(row.added) })));
client.close();
