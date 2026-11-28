import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

/**
 * 一个进程一个连接池。各模块的表放在各自的 schema 里（identity、catalog……），
 * 表定义在模块里，这里只提供连接。
 */
export function createDatabase(url: string) {
  const pool = new pg.Pool({ connectionString: url, max: 10, idleTimeoutMillis: 30_000 });
  const db = drizzle({ client: pool });
  return {
    db,
    pool,
    async ping(): Promise<void> {
      await db.execute(sql`select 1`);
    },
    close: () => pool.end(),
  };
}

export type Database = ReturnType<typeof createDatabase>;

export interface ModuleMigrations {
  module: string;
  folder: string;
}

/**
 * 按顺序执行各模块的迁移。每个模块有自己的迁移记录表（drizzle.__migrations_<模块>），
 * 以后把模块拆成独立服务、换独立数据库时，迁移历史可以原样带走。
 */
export async function runMigrations(database: Database, modules: readonly ModuleMigrations[]) {
  for (const m of modules) {
    await migrate(database.db, {
      migrationsFolder: m.folder,
      migrationsSchema: "drizzle",
      migrationsTable: `__migrations_${m.module}`,
    });
  }
}
