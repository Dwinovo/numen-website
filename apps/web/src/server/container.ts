import "server-only";
import { type Container, createContainer } from "@numen/composition";

// 开发时热更新会重复执行模块代码，挂在 globalThis 上避免重复建连接池
const g = globalThis as unknown as { __numenContainer?: Container };
export const container = (): Container => (g.__numenContainer ??= createContainer());
