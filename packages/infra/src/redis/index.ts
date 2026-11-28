import type { RateLimiter, RateLimitResult, RateLimitRule, TtlStore } from "@numen/kernel";
import { Redis } from "ioredis";

export const createRedis = (url: string): Redis =>
  new Redis(url, { maxRetriesPerRequest: 3, lazyConnect: false, enableAutoPipelining: true });

export class RedisTtlStore implements TtlStore {
  constructor(private readonly redis: Redis) {}

  get(key: string) {
    return this.redis.get(key);
  }
  getAndDelete(key: string) {
    return this.redis.getdel(key);
  }
  async set(key: string, value: string, ttlSeconds?: number) {
    if (ttlSeconds === undefined) await this.redis.set(key, value);
    else await this.redis.set(key, value, "EX", Math.max(1, Math.ceil(ttlSeconds)));
  }
  async delete(key: string) {
    await this.redis.del(key);
  }
  async increment(key: string, ttlSeconds: number) {
    const [[, count]] = (await this.redis.multi().incr(key).expire(key, ttlSeconds, "NX").exec()) as [
      [Error | null, number],
    ];
    return count;
  }
}

// 固定窗口计数：INCR，第一次时设过期；返回计数和剩余秒数。一次往返，原子执行。
const CONSUME = `
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return { n, redis.call('TTL', KEYS[1]) }
`;

export class RedisRateLimiter implements RateLimiter {
  constructor(private readonly redis: Redis) {}

  async consume(key: string, rule: RateLimitRule): Promise<RateLimitResult> {
    const [count, ttl] = (await this.redis.eval(
      CONSUME,
      1,
      `ratelimit:${key}:${rule.windowSeconds}`,
      rule.windowSeconds,
    )) as [number, number];
    return count <= rule.limit
      ? { allowed: true, retryAfterSeconds: 0 }
      : { allowed: false, retryAfterSeconds: Math.max(1, ttl) };
  }
}
