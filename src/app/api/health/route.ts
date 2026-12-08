import { NextResponse } from "next/server";
import { cacheHealth } from "@/infrastructure/cache/cache.service";

export async function GET() {
  const cache = await cacheHealth();
  return NextResponse.json(
    {
      status: "ok",
      cache,
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
