import { newId } from "./ids";

/**
 * 领域事件：模块之间传递副作用的唯一方式（同步调用走对方的公开接口）。
 * `type` 用「模块.事件」命名，如 `catalog.version_published`。
 */
export interface DomainEvent<TType extends string = string, TPayload = unknown> {
  readonly id: string;
  readonly type: TType;
  readonly occurredAt: Date;
  readonly payload: TPayload;
}

export const createEvent = <TType extends string, TPayload>(
  type: TType,
  payload: TPayload,
  occurredAt: Date = new Date(),
): DomainEvent<TType, TPayload> => ({ id: newId(), type, occurredAt, payload });

export type EventHandler<E extends DomainEvent = DomainEvent> = (event: E) => Promise<void>;

/**
 * 事件总线。现在是进程内实现；拆服务时换成 Redis Streams 或消息队列，
 * 发布方和订阅方的代码都不用改。
 */
export interface EventBus {
  publish(events: readonly DomainEvent[]): Promise<void>;
  subscribe<E extends DomainEvent>(type: E["type"], handler: EventHandler<E>): void;
}

/** 进程内事件总线：一个处理器失败不影响其他处理器，失败交给 onError。 */
export class InProcessEventBus implements EventBus {
  private readonly handlers = new Map<string, EventHandler[]>();

  constructor(private readonly onError: (error: unknown, event: DomainEvent) => void = () => {}) {}

  subscribe<E extends DomainEvent>(type: E["type"], handler: EventHandler<E>): void {
    const list = this.handlers.get(type) ?? [];
    list.push(handler as EventHandler);
    this.handlers.set(type, list);
  }

  async publish(events: readonly DomainEvent[]): Promise<void> {
    for (const event of events) {
      const list = this.handlers.get(event.type) ?? [];
      const results = await Promise.allSettled(list.map((h) => h(event)));
      for (const r of results) if (r.status === "rejected") this.onError(r.reason, event);
    }
  }
}
