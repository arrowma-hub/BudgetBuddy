import { sql } from "../../lib/db.js";

export default async function handler(req, res) {
  const { id } = req.query;

  if (req.method === "PATCH") {
    const rows = await sql`SELECT id, name, allocated FROM categories WHERE id = ${id}`;
    if (rows.length === 0) return res.status(404).json({ error: "not found" });
    const existing = rows[0];
    const name = req.body?.name !== undefined ? req.body.name : existing.name;
    const allocated =
      req.body?.allocated !== undefined ? Number(req.body.allocated) : Number(existing.allocated);
    await sql`UPDATE categories SET name = ${name}, allocated = ${allocated} WHERE id = ${id}`;
    return res.status(200).json({ id, name, allocated });
  }

  if (req.method === "DELETE") {
    await sql`DELETE FROM categories WHERE id = ${id}`;
    return res.status(204).end();
  }

  res.setHeader("Allow", "PATCH, DELETE");
  return res.status(405).json({ error: "Method not allowed" });
}
