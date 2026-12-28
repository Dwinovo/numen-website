import { mkdtemp, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MemoryObjectStorage } from "@numen/kernel/testing";
import { describe, expect, it } from "vitest";
import { createBackupUploader } from "./backup-upload";

describe("backup upload", () => {
  it("uploads recent dumps once and skips old or unrelated files", async () => {
    const dir = await mkdtemp(join(tmpdir(), "backups-"));
    const now = new Date("2026-12-02T04:30:00Z");
    await writeFile(join(dir, "numen-20261202-040000.dump"), "today");
    await writeFile(join(dir, "numen-20261120-040000.dump"), "old");
    await utimes(join(dir, "numen-20261120-040000.dump"), new Date("2026-11-20"), new Date("2026-11-20"));
    await writeFile(join(dir, "numen-20261202-040000.dump.part"), "half written");
    await writeFile(join(dir, "README"), "x");
    await utimes(join(dir, "numen-20261202-040000.dump"), now, now);

    const storage = new MemoryObjectStorage();
    const uploader = createBackupUploader({ dir, storage, log: () => {} });
    expect(await uploader.run(now)).toEqual(["numen-20261202-040000.dump"]);
    expect([...storage.objects.keys()]).toEqual(["postgres/numen-20261202-040000.dump"]);
    expect(await uploader.run(now)).toEqual([]);
  });

  it("does nothing when the directory is missing", async () => {
    const uploader = createBackupUploader({ dir: "/no/such/dir", storage: new MemoryObjectStorage(), log: () => {} });
    expect(await uploader.run()).toEqual([]);
  });
});
