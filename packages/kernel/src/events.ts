import type { ClientInfo } from "./client";
import { newId } from "./ids";

/**
 * 谁做的：登录用户的 ID 和发起请求的客户端。userId 为空表示系统自己（部署脚本、后台任务），
 * client 为空表示不是由网页请求触发的（命令行、后台任务）。
 * 跟着事件一起走，操作日志据此记录「谁、从哪里、做了什么」。
 */
export interface Actor {
  readonly userId: string | null;
  readonly client: ClientInfo | null;
}

export const SYSTEM_ACTOR: Actor = { userId: null, client: null };

/**
 * 领域事件：模块之间传递副作用的唯一方式（同步调用走对方的公开接口）。
 * `type` 用「模块.事件」命名，如 `catalog.version_submitted`。
 * 事件会存进发件箱再分发，payload 只放能原样存成 JSON 的值（ID、字符串、数字），不放 Date。
 */
export interface DomainEvent<TType extends string = string, TPayload = unknown> {
  readonly id: string;
  readonly type: TType;
  readonly occurredAt: Date;
  readonly actor: Actor;
  readonly payload: TPayload;
}

/** 一个模块对外发布的事件：事件名 → payload 类型。由发布方在自己的 index.ts 里声明。 */
export type EventMap = object;

export const createEvent = <TType extends string, TPayload>(
  type: TType,
  payload: TPayload,
  actor: Actor,
  occurredAt: Date = new Date(),
): DomainEvent<TType, TPayload> => ({ id: newId(), type, occurredAt, actor, payload });

export type EventHandler<E extends DomainEvent = DomainEvent> = (event: E) => Promise<void>;

/**
 * 事件总线。现在是进程内实现；拆服务时换成 Redis Streams 或消息队列，发布方和订阅方的代码都不用改。
 *
 * 投递是「至少一次」：发件箱分发失败会重试整条事件，所以处理器必须幂等（重复收到同一条事件不出错、不重复生效）。
 */
export interface EventBus<M extends EventMap = Record<string, unknown>> {
  /** 有处理器失败时抛出 EventDispatchError，其余处理器照常执行完 */
  publish(events: readonly DomainEvent[]): Promise<void>;
  subscribe<K extends keyof M & string>(type: K, handler: EventHandler<DomainEvent<K, M[K]>>): void;
  /** 收所有事件（操作日志用） */
  subscribeAll(handler: EventHandler): void;
}

export class EventDispatchError extends Error {
  constructor(
    readonly event: DomainEvent,
    readonly errors: readonly unknown[],
  ) {
    super(`${event.type} 有 ${errors.length} 个处理器失败：${errors.map(describe).join("；")}`);
    this.name = "EventDispatchError";
  }
}

const describe = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** 进程内事件总线：同一条事件的处理器并行执行，一个失败不影响其他的。 */
export class InProcessEventBus<M extends EventMap = Record<string, unknown>> implements EventBus<M> {
  private readonly handlers = new Map<string, EventHandler[]>();
  private readonly wildcard: EventHandler[] = [];

  subscribe<K extends keyof M & string>(type: K, handler: EventHandler<DomainEvent<K, M[K]>>): void {
    const list = this.handlers.get(type) ?? [];
    list.push(handler as EventHandler);
    this.handlers.set(type, list);
  }

  subscribeAll(handler: EventHandler): void {
    this.wildcard.push(handler);
  }

  async publish(events: readonly DomainEvent[]): Promise<void> {
    for (const event of events) {
      const list = [...(this.handlers.get(event.type) ?? []), ...this.wildcard];
      const results = await Promise.allSettled(list.map((h) => h(event)));
      const errors = results.flatMap((r) => (r.status === "rejected" ? [r.reason] : []));
      if (errors.length > 0) throw new EventDispatchError(event, errors);
    }
  }
}
