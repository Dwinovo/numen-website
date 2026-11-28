"use client";
import { createAuthClient } from "better-auth/react";

/** 浏览器端的 Better Auth 客户端：登录、退出、找回密码。注册走 /api/identity/register。 */
export const authClient = createAuthClient({ basePath: "/api/auth" });
