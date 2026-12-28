import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename, extname } from "node:path";
import { CosObjectStorage } from "@numen/infra";

/**
 * 把站方自己的静态文件（首页视频、大图）传到静态资源桶（static.numenai.cn 回源的那个，ADR site 0004）。
 * 文件名加上内容哈希，换了内容就是新地址，所以可以永久缓存；同样的内容传几次都是同一个 key。
 *
 *   pnpm --filter @numen/worker upload-static [--dir media] <文件>...
 *
 * 在运维的电脑上跑，用运维自己的密钥（网站运行时的密钥只能碰模组 jar 用的 incoming/、mod/ 两个前缀）：
 * TENCENT_SECRET_ID、TENCENT_SECRET_KEY、STATIC_COS_BUCKET，可选 COS_REGION（默认 ap-shanghai）；
 * 用临时密钥（如 tccli 登录得到的）时再给 TENCENT_SESSION_TOKEN。
 * 打印出来的 key 填进代码（如 components/home/HeroVideo.tsx）。
 */

const CONTENT_TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
};

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`缺少环境变量 ${name}`);
  return value;
}

const args = process.argv.slice(2);
const dirAt = args.indexOf("--dir");
const dir = dirAt >= 0 ? args.splice(dirAt, 2)[1] : "media";
if (!dir || args.length === 0) {
  console.error("用法：upload-static [--dir media] <文件>...");
  process.exit(1);
}

const storage = new CosObjectStorage({
  secretId: required("TENCENT_SECRET_ID"),
  secretKey: required("TENCENT_SECRET_KEY"),
  securityToken: process.env.TENCENT_SESSION_TOKEN,
  bucket: required("STATIC_COS_BUCKET"),
  region: process.env.COS_REGION ?? "ap-shanghai",
});

for (const file of args) {
  const ext = extname(file).toLowerCase();
  const contentType = CONTENT_TYPES[ext];
  if (!contentType) throw new Error(`${file}：不认识的扩展名 ${ext}`);
  const body = new Uint8Array(await readFile(file));
  const hash = createHash("sha256").update(body).digest("hex").slice(0, 10);
  const key = `${dir}/${basename(file, extname(file))}.${hash}${ext}`;
  await storage.put(key, body, { contentType, immutable: true });
  console.info(`${key}  ${(body.byteLength / 1024 / 1024).toFixed(2)} MB`);
}
