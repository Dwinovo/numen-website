import { readFileSync } from "node:fs";
import type { ContentScanner, ScanResult, ScanText } from "@numen/kernel";

interface Rule {
  word: string;
  /** true：出现就直接拒绝；false：标记给人工重点看 */
  reject: boolean;
}

const normalize = (s: string) => s.normalize("NFKC").toLowerCase();

/**
 * 敏感词检查。词表不进仓库（公开仓库里放词表等于教人绕过），部署时放在服务器上，
 * 用 MODERATION_KEYWORDS_FILE 指定路径。格式：一行一个词，# 开头是注释，! 开头表示出现就直接拒绝。
 * 全角半角、大小写统一后按子串匹配。
 *
 * 拒绝时给作者看的原因只说哪一处有问题，不说是哪个词；标记时给审核员看，写明命中的词。
 */
export class KeywordScanner implements ContentScanner {
  readonly key = "keywords";
  readonly label = "敏感词";
  private readonly rules: Rule[];

  constructor(rules: readonly Rule[]) {
    this.rules = rules.map((r) => ({ ...r, word: normalize(r.word) })).filter((r) => r.word !== "");
  }

  static parse(text: string): KeywordScanner {
    const rules = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line !== "" && !line.startsWith("#"))
      .map((line) =>
        line.startsWith("!") ? { word: line.slice(1).trim(), reject: true } : { word: line, reject: false },
      );
    return new KeywordScanner(rules);
  }

  static fromFile(path: string): KeywordScanner {
    return KeywordScanner.parse(readFileSync(path, "utf8"));
  }

  async scan(texts: readonly ScanText[]): Promise<ScanResult> {
    const rejected = new Set<string>();
    const flagged: string[] = [];
    for (const { source, text } of texts) {
      const haystack = normalize(text);
      for (const rule of this.rules) {
        if (!haystack.includes(rule.word)) continue;
        if (rule.reject) rejected.add(source);
        else flagged.push(`「${source}」含有「${rule.word}」`);
      }
    }
    if (rejected.size > 0) {
      return { verdict: "reject", reasons: [`「${[...rejected].join("、")}」里有不允许发布的内容`] };
    }
    return flagged.length > 0 ? { verdict: "flag", reasons: flagged } : { verdict: "pass", reasons: [] };
  }
}
