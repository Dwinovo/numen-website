import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import { CONTACT_EMAIL, QQ_GROUP } from "@/components/site/links";

export const metadata: Metadata = { title: "社区规范 · 言出法随" };

export default function GuidelinesPage() {
  return (
    <LegalPage title="社区规范" effective="2026 年 12 月 1 日">
      <p>
        这里是大家分享技能、人设和插件的地方。为了让社区保持友好、有用，发布内容和评论请遵守下面的规范。
        违反规范的内容会被拒绝发布或下架，情节严重的账号会被封禁。
      </p>

      <h2>一、不允许发布的内容</h2>
      <ul>
        <li>违反宪法和法律法规，危害国家安全、民族团结、社会稳定的内容；</li>
        <li>色情、低俗、赌博、暴力、恐怖、教唆犯罪的内容；</li>
        <li>侮辱、诽谤、骚扰他人，泄露他人隐私的内容；</li>
        <li>广告、刷屏、与资源无关的推广；</li>
        <li>抄袭、盗用他人作品，或未经授权搬运；</li>
        <li>外挂、恶意代码、破坏存档或服务器的内容，诱导下载不明文件的链接；</li>
        <li>冒充官方、他人或误导性的标题和简介。</li>
      </ul>

      <h2>二、发布资源</h2>
      <ul>
        <li>标题和简介要说清楚它能做什么，标签要符合实际。</li>
        <li>技能和人设只能包含文本文件；插件只能链接到 Modrinth、CurseForge、GitHub、MC 百科上的原发布页。</li>
        <li>搬运别人的作品要得到授权，并在说明里注明原作者和出处。</li>
        <li>审核一般在一两天内完成，被拒的版本会写明原因，改好后用更大的版本号重新提交。</li>
      </ul>

      <h2>三、评论</h2>
      <ul>
        <li>就事论事，友善交流；反馈问题时尽量写清楚复现步骤。</li>
        <li>不要发与资源无关的内容，不要刷屏。</li>
      </ul>

      <h2 id="report">四、投诉与举报</h2>
      <ul>
        <li>
          看到违规内容，点资源页或评论旁的「举报」，选一个原因并补充说明。审核员会尽快处理：举报成立的内容会被下架，
          不成立的会被驳回。请不要恶意举报。
        </li>
        <li>
          其他投诉（账号、侵权、个人信息等）请发邮件到 <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>，我们会在
          15 个工作日内处理；也可以在 QQ 群 <span className="mono">{QQ_GROUP}</span> 联系管理员。
        </li>
        <li>
          也可以向{" "}
          <a href="https://www.12377.cn/" target="_blank" rel="noopener">
            违法和不良信息举报中心
          </a>
          （电话 12377）举报。
        </li>
      </ul>

      <p>
        另见<Link href="/terms">用户协议</Link>和<Link href="/privacy">隐私政策</Link>。
      </p>
    </LegalPage>
  );
}
