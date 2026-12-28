/**
 * 端口的内存实现：给单元测试和本地开发用。纯 TypeScript，不依赖任何外部服务。
 */
import type { Clock } from "../clock";
import type { UsageCounter } from "../metrics";
import type {
  EmailMessage,
  EmailSender,
  ObjectStorage,
  RateLimiter,
  RateLimitResult,
  RateLimitRule,
  SmsMessage,
  SmsSender,
  StoredObject,
  TtlStore,
} from "../ports";

/** 可以手动拨动的时钟。 */
export class ManualClock implements Clock {
  constructor(private current = new Date("2026-01-01T00:00:00Z")) {}
  now(): Date {
    return new Date(this.current);
  }
  advance(seconds: number): void {
    this.current = new Date(this.current.getTime() + seconds * 1000);
  }
}

export class MemoryTtlStore implements TtlStore {
  private readonly data = new Map<string, { value: string; expiresAt: number }>();
  constructor(private readonly clock: Clock) {}

  private live(key: string) {
    const entry = this.data.get(key);
    if (entry && entry.expiresAt <= this.clock.now().getTime()) {
      this.data.delete(key);
      return undefined;
    }
    return entry;
  }

  async get(key: string) {
    return this.live(key)?.value ?? null;
  }
  async getAndDelete(key: string) {
    const value = this.live(key)?.value ?? null;
    this.data.delete(key);
    return value;
  }
  async set(key: string, value: string, ttlSeconds?: number) {
    const expiresAt =
      ttlSeconds === undefined ? Number.POSITIVE_INFINITY : this.clock.now().getTime() + ttlSeconds * 1000;
    this.data.set(key, { value, expiresAt });
  }
  async delete(key: string) {
    this.data.delete(key);
  }
  async increment(key: string, ttlSeconds: number) {
    const entry = this.live(key);
    const next = (entry ? Number(entry.value) : 0) + 1;
    this.data.set(key, {
      value: String(next),
      expiresAt: entry?.expiresAt ?? this.clock.now().getTime() + ttlSeconds * 1000,
    });
    return next;
  }
}

export class MemoryRateLimiter implements RateLimiter {
  private readonly store: MemoryTtlStore;
  constructor(private readonly clock: Clock) {
    this.store = new MemoryTtlStore(clock);
  }
  async consume(key: string, rule: RateLimitRule): Promise<RateLimitResult> {
    const windowIndex = Math.floor(this.clock.now().getTime() / 1000 / rule.windowSeconds);
    const count = await this.store.increment(`${key}:${windowIndex}`, rule.windowSeconds);
    if (count <= rule.limit) return { allowed: true, retryAfterSeconds: 0 };
    const windowEnd = (windowIndex + 1) * rule.windowSeconds;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil(windowEnd - this.clock.now().getTime() / 1000)),
    };
  }
}

/** 不真发短信，只记下来，测试里可以检查发了什么。 */
export class RecordingSmsSender implements SmsSender {
  readonly sent: SmsMessage[] = [];
  async send(message: SmsMessage) {
    this.sent.push(message);
    return { providerMessageId: `test-${this.sent.length}` };
  }
}

export class RecordingEmailSender implements EmailSender {
  readonly sent: EmailMessage[] = [];
  async send(message: EmailMessage) {
    this.sent.push(message);
    return { providerMessageId: `test-${this.sent.length}` };
  }
}

export class MemoryObjectStorage implements ObjectStorage {
  readonly objects = new Map<string, StoredObject>();
  async put(key: string, body: Uint8Array, options: { contentType: string }) {
    this.objects.set(key, { body, contentType: options.contentType });
  }
  async get(key: string) {
    return this.objects.get(key) ?? null;
  }
  async delete(key: string) {
    this.objects.delete(key);
  }
  publicUrl() {
    return null;
  }
}

/** 记下所有计数，测试里检查模块有没有在该计数的时候计数 */
export class RecordingUsageCounter implements UsageCounter {
  readonly counts: { metricKey: string; dimensions?: Record<string, string>; unique?: string }[] = [];
  async count(metricKey: string, options: { dimensions?: Record<string, string>; unique?: string } = {}) {
    this.counts.push({ metricKey, ...options });
  }
}
