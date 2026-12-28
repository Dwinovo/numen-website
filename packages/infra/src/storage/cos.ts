import type { DirectUpload, ObjectStorage, StoredObject } from "@numen/kernel";
import COS from "cos-nodejs-sdk-v5";
import type { UrlSigner } from "../cdn/url-sign";

export interface CosStorageOptions {
  secretId: string;
  secretKey: string;
  /** 用临时密钥（STS、tccli 登录）时一起给的令牌；长期密钥不用 */
  securityToken?: string | undefined;
  /** 存储桶，如 numen-1250000000 */
  bucket: string;
  /** 地域，如 ap-shanghai */
  region: string;
  /** 浏览器访问用的地址前缀（CDN / EdgeOne），如 https://files.numenai.cn；不给就由应用读出来转发 */
  publicBaseUrl?: string | undefined;
  /** CDN 开了鉴权时，给公开地址加签名 */
  signUrl?: UrlSigner | undefined;
  /** 直传地址走全球加速域名（桶要先开全球加速）：上传方在海外（GitHub Actions）时快很多 */
  accelerateUploads?: boolean | undefined;
}

const YEAR = 365 * 86400;

/** 腾讯云 COS。存储桶本身私有，公开的文件经 CDN 回源访问；直传用预签名的 PUT 地址 */
export class CosObjectStorage implements ObjectStorage, DirectUpload {
  private readonly cos: COS;

  constructor(private readonly options: CosStorageOptions) {
    this.cos = new COS({
      SecretId: options.secretId,
      SecretKey: options.secretKey,
      ...(options.securityToken ? { SecurityToken: options.securityToken } : {}),
    });
  }

  private target(key: string) {
    return { Bucket: this.options.bucket, Region: this.options.region, Key: key };
  }

  async put(
    key: string,
    body: Uint8Array,
    options: { contentType: string; immutable?: boolean; downloadName?: string },
  ) {
    await this.cos.putObject({
      ...this.target(key),
      Body: Buffer.from(body),
      ContentLength: body.byteLength,
      ContentType: options.contentType,
      // 内容永不改变的（带哈希的资源包）让 CDN 和浏览器永久缓存
      ...(options.immutable ? { CacheControl: `public, max-age=${YEAR}, immutable` } : {}),
      ...(options.downloadName
        ? { ContentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(options.downloadName)}` }
        : {}),
    });
  }

  async get(key: string): Promise<StoredObject | null> {
    try {
      const result = await this.cos.getObject(this.target(key));
      const contentType = result.headers?.["content-type"];
      return {
        body: new Uint8Array(result.Body),
        contentType: typeof contentType === "string" ? contentType : "application/octet-stream",
      };
    } catch (error) {
      if ((error as { statusCode?: number }).statusCode === 404) return null;
      throw error;
    }
  }

  async delete(key: string) {
    await this.cos.deleteObject(this.target(key));
  }

  uploadUrl(key: string, expiresSeconds: number): string {
    return this.cos.getObjectUrl({
      ...this.target(key),
      Method: "PUT",
      Sign: true,
      Expires: expiresSeconds,
      Protocol: "https:",
      UseAccelerate: this.options.accelerateUploads ?? false,
    });
  }

  publicUrl(key: string): string | null {
    const base = this.options.publicBaseUrl?.replace(/\/+$/, "");
    if (!base) return null;
    const url = `${base}/${key.split("/").map(encodeURIComponent).join("/")}`;
    return this.options.signUrl ? this.options.signUrl(url) : url;
  }
}
