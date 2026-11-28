import { NextResponse } from "next/server";
import { container } from "@/server/container";
import { errorResponse } from "@/server/http";

/**
 * 当前登录的人。页面本身不读 Cookie（这样公开页面能被 EdgeOne 缓存），
 * 右上角的账号区在浏览器里调这个接口。
 */
export async function GET(request: Request) {
  try {
    const viewer = await container().identity.accounts.viewer(request.headers);
    return NextResponse.json(
      { viewer: viewer && { username: viewer.username, displayName: viewer.displayName } },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
