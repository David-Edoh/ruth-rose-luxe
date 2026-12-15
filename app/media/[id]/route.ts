import { database } from "../../lib/database";

export async function GET(_: Request, { params }: RouteContext<"/media/[id]">) {
  const { id } = await params;
  if (!/^[a-f0-9-]{36}$/.test(id)) return new Response(null, {status: 404});
  const db = await database();
  const data = await db.execute({sql: "SELECT image FROM photos WHERE id=?", args: [id]});
  if (!data.rows.length) return new Response(null, {status: 404});
  return new Response(data.rows[0].image as ArrayBuffer, {headers: {
    "Content-Type": "image/webp", "Cache-Control": "public, max-age=86400, immutable",
    "X-Content-Type-Options": "nosniff",
  }});
}
