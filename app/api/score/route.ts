import { connection } from "next/server";
import { getScore, StoreUnavailable } from "@/lib/store";

export async function GET() {
  await connection();
  try {
    const score = await getScore();
    return Response.json(score, {
      headers: {
        // The CDN answers almost every viewer; the counter is read at most
        // about once every two seconds no matter how many people are watching.
        "Cache-Control": "public, max-age=0, s-maxage=2, stale-while-revalidate=8",
      },
    });
  } catch (err) {
    const status = err instanceof StoreUnavailable ? 503 : 500;
    return Response.json({ error: "unavailable" }, { status });
  }
}
