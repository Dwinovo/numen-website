import type { Db, Tx } from "@numen/db-kit";
import {
  type Actor,
  AppError,
  type Clock,
  isId,
  newId,
  type PermissionDefinition,
  systemClock,
  type TtlStore,
} from "@numen/kernel";
import { and, asc, eq, isNull, notInArray } from "drizzle-orm";
import { permission, profile, role, rolePermission, userRole } from "../db/schema";
import { emitIdentity } from "../emit";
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
  clock?: Clock;
}

const CACHE_TTL_SECONDS = 60;
const VERSION_KEY = "identity:perms-version";

export function createAuthorization({ db, store, clock = systemClock }: AuthorizationDeps) {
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

  async function require(userId: string, permissionKey: string): Promise<void> {
    if (!(await permissionsOf(userId)).has(permissionKey)) {
      throw new AppError("forbidden", "identity.forbidden", "没有权限");
    }
  }

  /** 授权人必须有 role.assign，而且拥有目标角色的全部权限，防止越级提权。actorId 为空表示系统操作。 */
  async function assertCanAssign(actorId: string | null, roleId: string) {
    if (actorId === null) return;
    await require(actorId, identityPermissions.roleAssign.key);
    const actor = await permissionsOf(actorId);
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

    require,

    /**
     * 管理别人（封禁等）时用：对方拥有的权限，操作人必须全都有，审核员不能封管理员。
     * actorId 为空表示系统操作。
     */
    async assertOutranks(actorId: string | null, targetId: string): Promise<void> {
      if (actorId === null) return;
      const [actor, target] = await Promise.all([permissionsOf(actorId), permissionsOf(targetId)]);
      if ([...target].some((key) => !actor.has(key))) {
        throw new AppError("forbidden", "identity.target_outranks_actor", "对方的权限比你高，不能这样操作");
      }
    },

    /** 全部角色，授予角色时选择用 */
    async roles() {
      return db
        .select({ key: role.key, name: role.name, description: role.description })
        .from(role)
        .orderBy(asc(role.createdAt));
    },

    async rolesOf(userId: string) {
      return db
        .select({ key: role.key, name: role.name })
        .from(userRole)
        .innerJoin(role, eq(role.id, userRole.roleId))
        .where(eq(userRole.userId, userId));
    },

    /** 授予角色。已经有了不报错；传入事务时和调用方的数据一起提交 */
    async grantRole(input: { userId: string; roleKey: string }, actor: Actor, tx?: Tx) {
      if (!isId(input.userId)) throw new AppError("not_found", "identity.user_not_found", "用户不存在");
      const r = await roleByKey(input.roleKey);
      await assertCanAssign(actor.userId, r.id);
      const write = async (t: Db | Tx) => {
        const [target] = await t
          .select({ userId: profile.userId })
          .from(profile)
          .where(eq(profile.userId, input.userId));
        if (!target) throw new AppError("not_found", "identity.user_not_found", "用户不存在");
        const added = await t
          .insert(userRole)
          .values({ userId: input.userId, roleId: r.id, grantedBy: actor.userId })
          .onConflictDoNothing()
          .returning({ userId: userRole.userId });
        if (added.length > 0) {
          await emitIdentity(t, clock, actor, { type: "identity.role_granted", payload: input });
        }
      };
      await (tx ? write(tx) : db.transaction(write));
      await invalidateAll();
    },

    async revokeRole(input: { userId: string; roleKey: string }, actor: Actor) {
      if (!isId(input.userId)) throw new AppError("not_found", "identity.user_not_found", "用户不存在");
      const r = await roleByKey(input.roleKey);
      await assertCanAssign(actor.userId, r.id);
      await db.transaction(async (tx) => {
        const removed = await tx
          .delete(userRole)
          .where(and(eq(userRole.userId, input.userId), eq(userRole.roleId, r.id)))
          .returning({ userId: userRole.userId });
        if (removed.length > 0) {
          await emitIdentity(tx, clock, actor, { type: "identity.role_revoked", payload: input });
        }
      });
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
