import type { Db } from "@numen/db-kit";
import { AppError, newId, type PermissionDefinition, type TtlStore } from "@numen/kernel";
import { and, eq, isNull, notInArray } from "drizzle-orm";
import { permission, profile, role, rolePermission, userRole } from "../db/schema";
import { identityPermissions } from "./permissions";

/** 内置角色的初始配置。只在第一次建角色、或某个权限第一次出现时生效，之后以后台的配置为准。 */
export interface RoleDefinition {
  key: string;
  name: string;
  description: string;
  permissions: readonly string[];
}

export interface AuthorizationDeps {
  db: Db;
  store: TtlStore;
}

const CACHE_TTL_SECONDS = 60;
const VERSION_KEY = "identity:perms-version";

export function createAuthorization({ db, store }: AuthorizationDeps) {
  const cacheKey = async (userId: string) => `identity:perms:${(await store.get(VERSION_KEY)) ?? "0"}:${userId}`;

  async function loadPermissions(userId: string): Promise<string[]> {
    const [p] = await db.select({ bannedAt: profile.bannedAt }).from(profile).where(eq(profile.userId, userId));
    // 没有资料（注册没走完）或被封禁的账号没有任何权限
    if (!p || p.bannedAt) return [];
    const rows = await db
      .selectDistinct({ key: rolePermission.permissionKey })
      .from(userRole)
      .innerJoin(rolePermission, eq(rolePermission.roleId, userRole.roleId))
      .innerJoin(permission, eq(permission.key, rolePermission.permissionKey))
      .where(and(eq(userRole.userId, userId), isNull(permission.deprecatedAt)));
    return rows.map((r) => r.key);
  }

  async function permissionsOf(userId: string): Promise<ReadonlySet<string>> {
    const key = await cacheKey(userId);
    const cached = await store.get(key);
    if (cached) return new Set(JSON.parse(cached) as string[]);
    const keys = await loadPermissions(userId);
    await store.set(key, JSON.stringify(keys), CACHE_TTL_SECONDS);
    return new Set(keys);
  }

  /** 让所有人的权限缓存失效（改了角色配置、封禁、授权时调用）。 */
  async function invalidateAll() {
    await store.increment(VERSION_KEY, 365 * 86400);
  }

  async function roleByKey(roleKey: string) {
    const [r] = await db.select().from(role).where(eq(role.key, roleKey));
    if (!r) throw new AppError("not_found", "identity.role_not_found", "角色不存在");
    return r;
  }

  /** 授权人必须有 role.assign，而且拥有目标角色的全部权限，防止越级提权。actorId 为空表示系统操作。 */
  async function assertCanAssign(actorId: string | null, roleId: string) {
    if (actorId === null) return;
    const actor = await permissionsOf(actorId);
    if (!actor.has(identityPermissions.roleAssign.key)) {
      throw new AppError("forbidden", "identity.forbidden", "没有权限");
    }
    const needed = await db
      .select({ key: rolePermission.permissionKey })
      .from(rolePermission)
      .where(eq(rolePermission.roleId, roleId));
    if (needed.some((n) => !actor.has(n.key))) {
      throw new AppError("forbidden", "identity.role_exceeds_actor", "不能授予比自己权限更高的角色");
    }
  }

  return {
    permissionsOf,

    async can(userId: string, permissionKey: string): Promise<boolean> {
      return (await permissionsOf(userId)).has(permissionKey);
    },

    async require(userId: string, permissionKey: string): Promise<void> {
      if (!(await permissionsOf(userId)).has(permissionKey)) {
        throw new AppError("forbidden", "identity.forbidden", "没有权限");
      }
    },

    async rolesOf(userId: string) {
      return db
        .select({ key: role.key, name: role.name })
        .from(userRole)
        .innerJoin(role, eq(role.id, userRole.roleId))
        .where(eq(userRole.userId, userId));
    },

    async grantRole(input: { actorId: string | null; userId: string; roleKey: string }, tx: Db = db) {
      const r = await roleByKey(input.roleKey);
      await assertCanAssign(input.actorId, r.id);
      await tx
        .insert(userRole)
        .values({ userId: input.userId, roleId: r.id, grantedBy: input.actorId })
        .onConflictDoNothing();
      await invalidateAll();
    },

    async revokeRole(input: { actorId: string | null; userId: string; roleKey: string }) {
      const r = await roleByKey(input.roleKey);
      await assertCanAssign(input.actorId, r.id);
      await db.delete(userRole).where(and(eq(userRole.userId, input.userId), eq(userRole.roleId, r.id)));
      await invalidateAll();
    },

    invalidateAll,

    /**
     * 把代码里声明的权限和内置角色同步进数据库，部署时执行，可以重复执行。
     * - 新权限：写入，并加到默认包含它的内置角色上
     * - 代码里删掉的权限：标记废弃（不再生效），不物理删除
     * - 缺少的内置角色：按默认配置新建；已有的角色不改，以后台配置为准
     */
    async syncCatalog(permissions: readonly PermissionDefinition[], builtinRoles: readonly RoleDefinition[]) {
      const declared = new Map(permissions.map((p) => [p.key, p]));
      if (declared.size !== permissions.length) throw new Error("权限 key 有重复");
      for (const r of builtinRoles) {
        for (const key of r.permissions) {
          if (!declared.has(key)) throw new Error(`角色 ${r.key} 引用了未声明的权限 ${key}`);
        }
      }

      const result = await db.transaction(async (tx) => {
        const existing = new Set((await tx.select({ key: permission.key }).from(permission)).map((r) => r.key));
        const added = [...declared.keys()].filter((k) => !existing.has(k));

        for (const def of declared.values()) {
          await tx
            .insert(permission)
            .values({ key: def.key, description: def.description })
            .onConflictDoUpdate({ target: permission.key, set: { description: def.description, deprecatedAt: null } });
        }
        const deprecated = await tx
          .update(permission)
          .set({ deprecatedAt: new Date() })
          .where(and(notInArray(permission.key, [...declared.keys()]), isNull(permission.deprecatedAt)))
          .returning({ key: permission.key });

        const createdRoles: string[] = [];
        for (const def of builtinRoles) {
          let [r] = await tx.select({ id: role.id }).from(role).where(eq(role.key, def.key));
          let grant: readonly string[];
          if (!r) {
            [r] = await tx
              .insert(role)
              .values({ id: newId(), key: def.key, name: def.name, description: def.description, builtin: true })
              .returning({ id: role.id });
            createdRoles.push(def.key);
            grant = def.permissions;
          } else {
            grant = def.permissions.filter((k) => added.includes(k));
          }
          if (grant.length > 0) {
            await tx
              .insert(rolePermission)
              .values(grant.map((permissionKey) => ({ roleId: r!.id, permissionKey })))
              .onConflictDoNothing();
          }
        }
        return { added, deprecated: deprecated.map((d) => d.key), createdRoles };
      });

      await invalidateAll();
      return result;
    },
  };
}

export type Authorization = ReturnType<typeof createAuthorization>;
