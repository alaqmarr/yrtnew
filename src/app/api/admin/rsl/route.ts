import { NextRequest, NextResponse } from "next/server";
import { requireStaffOrAdmin } from "@/infrastructure/auth/guards";
import { cacheDelPrefix, cacheGetOrSet } from "@/infrastructure/cache/cache.service";

const RSL_BASE_URL = process.env.RSL_BASE_URL || "https://rsl.alaqmar.dev";
const RSL_API_KEY =
  process.env.RSL_API_KEY ||
  "rpk_live_YMzysplBDL5iXM48L1OLDXDT0dysiF3RvgCaS2cdsbY";
const RSL_CACHE_PREFIX = "yrt:v1:rsl:proxy:";

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requireStaffOrAdmin();
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(req.url);
    const days = searchParams.get("days") || "30";
    const refresh = searchParams.get("refresh") === "1";

    if (refresh) {
      await cacheDelPrefix(`${RSL_CACHE_PREFIX}${days}`);
    }

    const payload = await cacheGetOrSet(
      `${RSL_CACHE_PREFIX}${days}`,
      60,
      async () => {
        const [clientDataRes, healthRes] = await Promise.all([
          fetch(
            `${RSL_BASE_URL}/api/v1/client/data?include=client,gate,billing,invoices,payments,contracts,fleet,domains,tickets,releases,analytics&days=${encodeURIComponent(
              days
            )}`,
            {
              headers: {
                "x-api-key": RSL_API_KEY,
                Accept: "application/json",
              },
              cache: "no-store",
            }
          ),
          fetch(`${RSL_BASE_URL}/api/v1/health`, {
            headers: {
              "x-api-key": RSL_API_KEY,
              Accept: "application/json",
            },
            cache: "no-store",
          }).catch(() => null),
        ]);

        if (!clientDataRes.ok) {
          const errText = await clientDataRes.text();
          throw new Error(
            `HTTP ${clientDataRes.status}: ${errText.slice(0, 200)}`
          );
        }

        const clientDataJson = await clientDataRes.json();
        const healthJson =
          healthRes && healthRes.ok ? await healthRes.json() : null;

        return {
          data: clientDataJson.data || clientDataJson,
          health: healthJson,
          baseUrl: RSL_BASE_URL,
          clientId: "cli_01M5097SAH26DX9400N6WSYY1Q",
        };
      }
    );

    return NextResponse.json(payload, {
      headers: { "Cache-Control": "private, max-age=30" },
    });
  } catch (error) {
    console.error("GET /api/admin/rsl error:", error);
    return NextResponse.json(
      { error: (error as Error).message || "Failed to query RSL Server" },
      { status: 500 }
    );
  }
}
