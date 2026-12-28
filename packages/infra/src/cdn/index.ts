import type { CdnPurger } from "@numen/kernel";
import * as tencentcloud from "tencentcloud-sdk-nodejs-teo";

/** 没有 CDN（本地开发）：什么都不用刷新 */
export class NoopCdnPurger implements CdnPurger {
  async purgeAll() {}
  async purgeUrls() {}
}

export interface EdgeOneConfig {
  secretId: string;
  secretKey: string;
  zoneId: string;
  hosts: readonly string[];
}

/** 腾讯云 EdgeOne：按域名刷新整站缓存，或按网址刷新几个文件。任务是异步的，提交成功即返回，几分钟内全网生效 */
export class EdgeOneCdnPurger implements CdnPurger {
  private readonly client: InstanceType<typeof tencentcloud.teo.v20220901.Client>;

  constructor(private readonly config: EdgeOneConfig) {
    this.client = new tencentcloud.teo.v20220901.Client({
      credential: { secretId: config.secretId, secretKey: config.secretKey },
      profile: { httpProfile: { reqTimeout: 15 } },
    });
  }

  async purgeAll() {
    await this.purge("purge_host", this.config.hosts);
  }

  async purgeUrls(urls: readonly string[]) {
    if (urls.length > 0) await this.purge("purge_url", urls);
  }

  private async purge(type: "purge_host" | "purge_url", targets: readonly string[]) {
    const res = await this.client.CreatePurgeTask({ ZoneId: this.config.zoneId, Type: type, Targets: [...targets] });
    const failed = res.FailedList ?? [];
    if (failed.length > 0) {
      throw new Error(`EdgeOne 刷新失败：${failed.map((f) => `${f.Targets.join(",")} ${f.Reason}`).join("；")}`);
    }
  }
}
