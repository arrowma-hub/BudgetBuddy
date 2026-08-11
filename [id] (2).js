import { randomUUID } from "crypto";
import { sql } from "../../lib/db.js";

export default async function handler(req, res) {
  if (req.method === "GET") {
    const rows =
      await sql`SELECT id, type, amount, category_id, note, date FROM transactions ORDER BY date DESC`;
    return res.status(200).json(
      rows.map((r) => ({
        id: r.id,
        type: r.type,
        amount: Number(r.amount),
        categoryId: r.category_id,
        note: r.note,
        date: r.date,
      }))
    );
  }

  if (req.method === "POST") {
    const { type, amount, categoryId = null, note = "", date } = req.body || {};
    if (!["expense", "income"].includes(type)) {
      return res.status(400).json({ error: "invalid type" });
    }
    const amt = Number(amount);
    if (!amt || amt <= 0) return res.status(400).json({ error: "invalid amount" });
    const id = randomUUID();
    const txDate = date || new Date().toISOString().slice(0, 10);
    const finalCategoryId = type === "expense" ? categoryId : null;
    await sql`INSERT INTO transactions (id, type, amount, category_id, note, date)
              VALUES (${id}, ${type}, ${amt}, ${finalCategoryId}, ${note}, ${txDate})`;
    return res.status(201).json({ id, type, amount: amt, categoryId: finalCategoryId, note, date: txDate });
  }

  res.setHeader("Allow", "GET, POST");
  return res.status(405).json({ error: "Method not allowed" });
}
