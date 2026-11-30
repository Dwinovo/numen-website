/**
 * identity 模块的表，全部在 PostgreSQL 的 `identity` schema 里。
 * 别的模块只存这里的用户 ID，不建外键、不联表；要用户信息就调 identity 的接口。
 *
 * user / session / account / verification 是 Better Auth 的表，属性名必须和它的字段名一致。
 */
import { createdAt, outboxTable, updatedAt } from "@numen/db-kit";
import { sql } from "drizzle-orm";
import { boolean, check, index, pgSchema, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

export const identity = pgSchema("identity");

// ---- Better Auth ----

export const user = identity.table("user", {
  id: uuid("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = identity.table(
  "session",
  {
    id: uuid("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = identity.table(
  "account",
  {
    id: uuid("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = identity.table(
  "verification",
  {
    id: uuid("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

// ---- 站点自己的资料 ----

/**
 * 公开资料和账号状态。username 用在个人主页和资源地址里（/u/xxx、/skills/xxx/...）。
 * kind = system 是站点自己的账号（如发布官方技能的 numen），没有密码、不能登录、不需要手机号。
 */
export const profile = identity.table(
  "profile",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    /** 小写存储 */
    kind: text("kind", { enum: ["person", "system"] })
      .notNull()
      .default("person"),
    username: text("username").notNull(),
    displayName: text("display_name").notNull(),
    bio: text("bio").notNull().default(""),
    /** E.164，如 +8613800138000。一个手机号只能绑一个账号 */
    phone: text("phone"),
    phoneVerifiedAt: timestamp("phone_verified_at", { withTimezone: true }),
    bannedAt: timestamp("banned_at", { withTimezone: true }),
    banReason: text("ban_reason"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("profile_username_key").on(t.username),
    uniqueIndex("profile_phone_key").on(t.phone),
    // 真人账号必须验证过手机号
    check(
      "profile_person_phone",
      sql`${t.kind} = 'system' or (${t.phone} is not null and ${t.phoneVerifiedAt} is not null)`,
    ),
  ],
);

// ---- 角色权限（RBAC）----
// 权限是代码里定义的常量（各模块声明自己的），角色是数据，后台可以增删改。

export const role = identity.table("role", {
  id: uuid("id").primaryKey(),
  /** 稳定的英文标识，如 admin */
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  /** 内置角色不能删除 */
  builtin: boolean("builtin").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const permission = identity.table("permission", {
  /** 如 resource.publish */
  key: text("key").primaryKey(),
  description: text("description").notNull().default(""),
  /** 代码里已经不再声明的权限标记为废弃，不直接删，避免误删角色配置 */
  deprecatedAt: timestamp("deprecated_at", { withTimezone: true }),
});

export const rolePermission = identity.table(
  "role_permission",
  {
    roleId: uuid("role_id")
      .notNull()
      .references(() => role.id, { onDelete: "cascade" }),
    permissionKey: text("permission_key")
      .notNull()
      .references(() => permission.key, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.roleId, t.permissionKey] })],
);

export const userRole = identity.table(
  "user_role",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => role.id, { onDelete: "cascade" }),
    grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().default(sql`now()`),
    /** 谁授予的；系统自动授予为空 */
    grantedBy: uuid("granted_by"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.roleId] }), index("user_role_role_id_idx").on(t.roleId)],
);

export const authTables = { user, session, account, verification };

export const outbox = outboxTable(identity);
