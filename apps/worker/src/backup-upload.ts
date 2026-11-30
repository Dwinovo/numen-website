import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import type { ObjectStorage } from "@numen/kernel";

export interface BackupUploadOptions {
  /** backup 容器导出备份的目录（只读挂进 worker） */
  dir: string;
  storage: ObjectStorage;
  /** 只传最近这么久导出的备份：更早的已经传过，异地也有自己的保留期 */
  recentMs?: number;
  log?: (line: string) => void;
}

const BACKUP_FILE = /^numen-\d{8}-\d{6}\.dump$/;
const DAY_MS = 86_400_000;

/**
 * 把服务器上新导出的数据库备份传一份到异地（COS）。可以反复执行：本进程传过的不再传；
 * 进程重启后会把最近的再传一次，异地桶开了版本控制，重复上传只多一个版本，不会丢。
 * 密钥对异地桶只有写入权限，所以这里不查对面有没有，也不删对面的东西。
 */
export function createBackupUploader(options: BackupUploadOptions) {
  const uploaded = new Set<string>();
  const recentMs = options.recentMs ?? 2 * DAY_MS;
  const log = options.log ?? ((line) => console.info(line));

  return {
    /** 返回这次传了哪些文件 */
    async run(now: Date = new Date()): Promise<string[]> {
      const names = (await readdir(options.dir).catch(() => [])).filter((n) => BACKUP_FILE.test(n)).sort();
      const sent: string[] = [];
      for (const name of names) {
        if (uploaded.has(name)) continue;
        const file = join(options.dir, name);
        if (now.getTime() - (await stat(file)).mtimeMs > recentMs) continue;
        await options.storage.put(`postgres/${name}`, await readFile(file), {
          contentType: "application/octet-stream",
        });
        uploaded.add(name);
        sent.push(name);
        log(`[backup-upload] ${name}`);
      }
      return sent;
    },
  };
}
