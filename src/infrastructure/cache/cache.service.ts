import Redis from "ioredis";

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

const MAX_MEMORY_ENTRIES = 256;
const DEFAULT_REDIS_URL = process.env.REDIS_URL || "redis://127.0.0.1:13535";

declare global {
  // eslint-disable-next-line no-var
  var __yrt_redis: Redis | null | undefined;
  // eslint-disable-next-line no-var
  var __yrt_redis_configured: boolean | undefined;
  // eslint-disable-next-line no-var
  var __yrt_redis_retry_after: number | undefined;
  // eslint-disable-next-line no-var
  var __yrt_mem_cache: Map<string, MemoryEntry> | undefined;
}

const memCache: Map<string, MemoryEntry> =
  globalThis.__yrt_mem_cache ?? new Map<string, MemoryEntry>();
if (process.env.NODE_ENV !== "production") {
  globalThis.__yrt_mem_cache = memCache;
}

function getMem(key: string): string | null {
  const entry = memCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memCache.delete(key);
    return null;
  }
  // Refresh LRU order
  memCache.delete(key);
  memCache.set(key, entry);
  return entry.value;
}

function setMem(key: string, value: string, ttlSeconds: number): void {
  if (memCache.has(key)) memCache.delete(key);
  while (memCache.size >= MAX_MEMORY_ENTRIES) {
    const oldestKey = memCache.keys().next().value;
    if (oldestKey !== undefined) memCache.delete(oldestKey);
    else break;
  }
  memCache.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

function delMemPrefix(prefix: string): void {
  for (const key of Array.from(memCache.keys())) {
    if (key.startsWith(prefix)) {
      memCache.delete(key);
    }
  }
}

async function getRedisClient(): Promise<Redis | null> {
  if (process.env.NEXT_PHASE === "phase-production-build") {
    return null;
  }

  const now = Date.now();
  if (globalThis.__yrt_redis_retry_after && now < globalThis.__yrt_redis_retry_after) {
    return null;
  }

  if (globalThis.__yrt_redis && globalThis.__yrt_redis.status === "ready") {
    return globalThis.__yrt_redis;
  }

  try {
    if (!globalThis.__yrt_redis) {
      const client = new Redis(DEFAULT_REDIS_URL, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        connectTimeout: 800,
        commandTimeout: 800,
        enableOfflineQueue: false,
        retryStrategy: () => null,
      });
      client.on("error", () => {
        globalThis.__yrt_redis_retry_after = Date.now() + 15_000;
      });
      globalThis.__yrt_redis = client;
    }

    const client = globalThis.__yrt_redis;
    if (client.status !== "ready") {
      await client.connect();
    }

    if (!globalThis.__yrt_redis_configured) {
      globalThis.__yrt_redis_configured = true;
      await Promise.allSettled([
        client.config("SET", "maxmemory", "100mb"),
        client.config("SET", "maxmemory-policy", "allkeys-lru"),
      ]);
    }

    return client;
  } catch {
    globalThis.__yrt_redis_retry_after = Date.now() + 15_000;
    return null;
  }
}

export async function cacheGetOrSet<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>
): Promise<T> {
  const redis = await getRedisClient();

  if (redis) {
    try {
      const hit = await redis.get(key);
      if (hit !== null) {
        return JSON.parse(hit) as T;
      }
    } catch {
      // Fallback below
    }
  } else {
    const memHit = getMem(key);
    if (memHit !== null) {
      return JSON.parse(memHit) as T;
    }
  }

  const fresh = await fetcher();
  const serialized = JSON.stringify(fresh);

  if (redis) {
    try {
      await redis.set(key, serialized, "EX", ttlSeconds);
    } catch {
      setMem(key, serialized, ttlSeconds);
    }
  } else {
    setMem(key, serialized, ttlSeconds);
  }

  return fresh;
}

export async function cacheDelPrefix(prefix: string): Promise<void> {
  delMemPrefix(prefix);
  const redis = await getRedisClient();
  if (!redis) return;

  try {
    let cursor = "0";
    do {
      const [nextCursor, keys] = await redis.scan(
        cursor,
        "MATCH",
        `${prefix}*`,
        "COUNT",
        100
      );
      cursor = nextCursor;
      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } while (cursor !== "0");
  } catch {
    // Non-fatal invalidation failure; short TTL expires entry naturally
  }
}

export async function cacheHealth(): Promise<{
  backend: "redis" | "memory";
  connected: boolean;
  maxMemoryMb: number;
  usedMemoryHuman: string;
  keysCount: number;
}> {
  const redis = await getRedisClient();
  if (redis) {
    try {
      const [infoMem, dbSize] = await Promise.all([
        redis.info("memory"),
        redis.dbsize(),
      ]);
      const match = infoMem.match(/used_memory_human:([^\r\n]+)/);
      return {
        backend: "redis",
        connected: true,
        maxMemoryMb: 100,
        usedMemoryHuman: match ? match[1].trim() : "unknown",
        keysCount: dbSize,
      };
    } catch {
      // Fallback
    }
  }

  return {
    backend: "memory",
    connected: false,
    maxMemoryMb: 100,
    usedMemoryHuman: `${(Buffer.byteLength(JSON.stringify(Array.from(memCache.values()))) / 1024).toFixed(1)}K`,
    keysCount: memCache.size,
  };
}
