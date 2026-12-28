import { describe, expect, it } from "vitest";
import { describeDevice } from "./device";

describe("describeDevice", () => {
  it("认出常见的系统和浏览器", () => {
    const cases: [string, string, boolean][] = [
      [
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
        "Windows · Chrome",
        false,
      ],
      [
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36 Edg/141.0.0.0",
        "Windows · Edge",
        false,
      ],
      [
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
        "iPhone · Safari",
        true,
      ],
      [
        "Mozilla/5.0 (Linux; Android 14; V2309A) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36 MicroMessenger/8.0.50",
        "Android · 微信",
        true,
      ],
      ["Mozilla/5.0 (Macintosh; Intel Mac OS X 14.5; rv:131.0) Gecko/20100101 Firefox/131.0", "macOS · Firefox", false],
    ];
    for (const [ua, name, mobile] of cases) expect(describeDevice(ua)).toMatchObject({ name, mobile });
  });

  it("认不出时不瞎猜", () => {
    expect(describeDevice(null)).toEqual({ name: "未知设备", system: null, browser: null, mobile: false });
    expect(describeDevice("curl/8.0").name).toBe("未知设备");
  });
});
