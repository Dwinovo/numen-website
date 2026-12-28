import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { AppError, type DirectUpload, type ObjectStorage, type StoredObject } from "@numen/kernel";

/**
 * 开发用：对象存在本机目录里。没有公开地址，下载由应用读出来转发。
 * 内容类型记在同名的 .type 文件里。
 */
export class LocalObjectStorage implements ObjectStorage {
  private readonly root: string;

  constructor(root: string) {
    this.root = resolve(root);
  }

  private path(key: string) {
    const full = resolve(this.root, key);
    if (!full.startsWith(this.root + sep)) throw new Error(`对象 key 不合法：${key}`);
    return full;
  }

  async put(key: string, body: Uint8Array, options: { contentType: string }) {
    const file = this.path(key);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, body);
    await writeFile(`${file}.type`, options.contentType);
  }

  async get(key: string): Promise<StoredObject | null> {
    const file = this.path(key);
    try {
      const [body, contentType] = await Promise.all([readFile(file), readFile(`${file}.type`, "utf8")]);
      return { body: new Uint8Array(body), contentType };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  async delete(key: string) {
    const file = this.path(key);
    await Promise.all([rm(file, { force: true }), rm(`${file}.type`, { force: true })]);
  }

  publicUrl(): string | null {
    return null;
  }
}

/** 本机目录没有能给外面直接 PUT 的地址：要直传就配 COS（STATIC_STORAGE_PROVIDER=cos） */
export class NoDirectUpload implements DirectUpload {
  uploadUrl(): string {
    throw new AppError("unavailable", "storage.direct_upload_unavailable", "这个环境的存储不支持直传");
  }
}
