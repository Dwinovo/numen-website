import "server-only";
import { AppError } from "@numen/kernel";
import { container } from "./container";
import { downloadResponse, visitorFingerprint } from "./http";

const loginRequired = () => new AppError("unauthorized", "identity.login_required", "请先登录 Numen 社区站");

export async function websiteViewer(request: Request) {
  const viewer = await container().identity.accounts.viewer(request.headers);
  if (!viewer) throw loginRequired();
  return viewer;
}

/** /me 只认游戏授权。显式传入无效凭据时不能回退到网页 Cookie。 */
export async function gameProfile(request: Request) {
  const auth = request.headers.get("authorization");
  if (auth === null) throw loginRequired();
  return container().identity.game.verify(auth, "profile:read");
}

export async function communityDownload(request: Request, versionId: string, resourceId?: string) {
  const auth = request.headers.get("authorization");
  if (resourceId !== undefined && auth !== null) await container().identity.game.verify(auth, "resources:download");
  else await websiteViewer(request);
  const target = await container().catalog.download(versionId, visitorFingerprint(request), resourceId);
  if (!target) throw new AppError("not_found", "catalog.version_not_found", "指定的版本不可用");
  return downloadResponse(target);
}

export function privateResponse(response: Response) {
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}
