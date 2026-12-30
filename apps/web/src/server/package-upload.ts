import type { PackageFile, PackageKind } from "@numen/catalog";
import { AppError } from "@numen/kernel";

/** paths 保存原始路径。multipart 的 filename 参数可能将双引号和换行的转义序列解码。
 * 仅在核对该参数时考虑这层传输编码，交给发布规则的始终是 paths 原值。 */
function matchesFileName(fileName: string, path: string) {
  return fileName === path || fileName === path.replace(/%(?:22|0A|0D)/gi, decodeURIComponent);
}

export async function uploadedFiles(form: FormData, kind: PackageKind): Promise<PackageFile[]> {
  const uploads = form.getAll("files");
  const paths = form.getAll("paths");
  if (uploads.length !== paths.length) throw new AppError("invalid", "request.invalid", "文件和路径对不上");
  return Promise.all(
    uploads.map(async (file, i) => {
      const path = paths[i];
      if (typeof file === "string" || typeof path !== "string") {
        throw new AppError("invalid", "request.invalid", "文件和路径对不上");
      }
      if (kind.install.format === "markdown" && !matchesFileName(file.name, path)) {
        throw new AppError("invalid", "request.invalid", "文件名与上传的原始文件不一致，请重新选择文件");
      }
      return { path, bytes: new Uint8Array(await file.arrayBuffer()) };
    }),
  );
}
