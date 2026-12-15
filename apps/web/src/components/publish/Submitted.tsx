import type { ResourceKind } from "@numen/catalog/rules";
import { Check, Clock } from "lucide-react";
import Link from "next/link";
import { resourceHref } from "@/components/catalog/format";
import { NavIcon } from "@/components/site/NavIcon";
import styles from "./publish.module.css";
import type { PublishResult } from "./types";

interface Stage {
  title: string;
  note: string;
  state: "done" | "now" | "todo";
}

/**
 * 提交之后：用进度告诉作者现在到哪一步、接下来会发生什么。
 * 步骤照实际流程：提交后先过自动检查（后台异步跑，这时还没有结果），再人工审核，通过后公开；免审的直接公开。
 */
export function Submitted({
  result,
  kind,
  title,
  version,
  contents,
  username,
}: {
  result: PublishResult;
  kind: ResourceKind;
  title: string;
  version: string;
  /** 交了什么：「6 个文件，41 KB」「2 个下载链接」 */
  contents: string;
  username: string;
}) {
  const published = result.status === "published";
  const stages: Stage[] = published
    ? [
        { title: "提交", note: contents, state: "done" },
        { title: "公开", note: `已经出现在${kind.label}列表和你的主页上`, state: "done" },
      ]
    : [
        { title: "提交", note: contents, state: "done" },
        { title: "自动检查", note: "看看有没有敏感内容，几分钟内完成", state: "now" },
        { title: "人工审核", note: "通常一两天内，结果会发到通知", state: "todo" },
        { title: "公开", note: `出现在${kind.label}列表和你的主页上`, state: "todo" },
      ];

  return (
    <section className={`rise-in ${styles.done}`} role="status">
      <div className={styles.doneHead}>
        <span className={styles.doneIcon} aria-hidden="true">
          <NavIcon name={kind.key} size={24} />
        </span>
        <div>
          <h2>{published ? "已公开" : "已提交，等待审核"}</h2>
          <p>
            {kind.label}「{title}」{version}
          </p>
        </div>
      </div>
      <ol className={styles.timeline}>
        {stages.map((s) => (
          <li key={s.title} data-state={s.state}>
            <span className={styles.timelineDot} aria-hidden="true">
              {s.state === "done" && <Check />}
              {s.state === "now" && <Clock />}
            </span>
            <div>
              <strong>{s.title}</strong>
              <small>{s.note}</small>
            </div>
            <span className={styles.timelineWhen}>
              {s.state === "done" ? "刚刚" : s.state === "now" ? "进行中" : ""}
            </span>
          </li>
        ))}
      </ol>
      <div className={styles.doneActions}>
        {published ? (
          <Link className="btn btn-primary" href={resourceHref(kind.pathSegment, username, result.name)}>
            去看看
          </Link>
        ) : (
          <Link className="btn btn-primary" href="/me/resources">
            去我的发布
          </Link>
        )}
        {/* 整页重新打开，表单回到初始状态 */}
        <a className="btn" href="/publish">
          再发布一个
        </a>
      </div>
    </section>
  );
}
