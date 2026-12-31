import { db, fail } from "@/lib/db";

const MAX_TEAMS = 40;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
  if (!name) return fail(400, "Skriv inn et lagnavn.");
  if (name.length > 30) return fail(400, "Lagnavnet kan ha maks 30 tegn.");
  const { count, error: countError } = await db().from("teams").select("id", { count: "exact", head: true });
  if (countError) throw new Error(countError.message);
  if ((count ?? 0) >= MAX_TEAMS) return fail(409, "Quizen er full.");
  const { data, error } = await db().from("teams").insert({ name } as never).select("token").single();
  if (error?.code === "23505") return fail(409, "Det lagnavnet er tatt. Velg et annet.");
  if (error) throw new Error(error.message);
  return Response.json({ token: (data as { token: string }).token });
}
