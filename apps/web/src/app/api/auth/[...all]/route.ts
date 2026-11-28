import { container } from "@/server/container";

/** 登录、退出、找回密码等交给 Better Auth（注册不在这里，见 /api/identity/register）。 */
const handler = (request: Request) => container().identity.auth.handler(request);

export { handler as GET, handler as POST };
