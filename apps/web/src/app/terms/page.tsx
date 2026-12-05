import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import { CONTACT_EMAIL, OPERATOR } from "@/components/site/links";

export const metadata: Metadata = { title: "用户协议 · 言出法随" };

export default function TermsPage() {
  return (
    <LegalPage title="用户协议" effective="2026 年 12 月 1 日">
      <p>
        欢迎使用言出法随（numenai.cn，以下简称「本站」）。本站是 Minecraft 模组「言出法随（Numen）」的社区分享站， 由
        {OPERATOR}运营。注册或使用本站即表示你同意本协议、
        <Link href="/privacy">隐私政策</Link>和<Link href="/guidelines">社区规范</Link>。
      </p>

      <h2>一、账号</h2>
      <ul>
        <li>注册需要验证手机号，一个手机号只能注册一个账号；请提供真实有效的信息。</li>
        <li>账号只供你本人使用，请妥善保管密码；通过你的账号进行的操作视为你本人的行为。</li>
        <li>用户名不得冒充他人、官方或含有违法违规内容，本站有权要求修改或收回。</li>
      </ul>

      <h2>二、你发布的内容</h2>
      <ul>
        <li>你发布的技能、人设、插件链接和评论，著作权归你或原权利人所有。</li>
        <li>发布资源时你选择一个许可证，其他人按这个许可证使用你的内容。你确认自己有权按该许可证发布这些内容。</li>
        <li>为了展示和分发你的内容，你授予本站在本站范围内存储、复制、展示、提供下载的权利。</li>
        <li>技能、人设、插件链接先审核后公开；评论发表后公开，可能被举报和处理。</li>
        <li>发布的版本公开后不能修改，只能发布新版本；你可以删除自己的评论。</li>
      </ul>

      <h2>三、禁止的行为</h2>
      <p>
        不得利用本站制作、发布、传播法律法规禁止的内容，具体见<Link href="/guidelines">社区规范</Link>。另外不得：
      </p>
      <ul>
        <li>批量注册、刷下载、刷评论，或用自动化手段干扰本站正常运行；</li>
        <li>上传或链接含有恶意代码、外挂、破坏他人存档或设备的内容；</li>
        <li>侵犯他人的著作权、商标权、隐私等合法权益；</li>
        <li>攻击、扫描本站，或绕过访问限制。</li>
      </ul>

      <h2>四、处理违规</h2>
      <p>
        对违反本协议或社区规范的内容和账号，本站可以视情节拒绝发布、下架内容、删除评论、限制功能或封禁账号，
        并按法律要求保存有关记录、向有关部门报告。你可以通过举报功能反映违规内容。
      </p>

      <h2>五、免责</h2>
      <ul>
        <li>资源由用户发布，本站进行审核但无法保证其准确、完整或适合你的用途，使用前请自行判断。</li>
        <li>插件为外部链接，下载和使用以原发布平台的规则为准。</li>
        <li>因不可抗力、网络故障、系统维护等原因导致服务中断，本站会尽快恢复，但不承担由此造成的间接损失。</li>
        <li>本站与 Mojang、Microsoft 无关；Minecraft 是 Mojang Synergies AB 的商标。</li>
      </ul>

      <h2>六、协议变更和终止</h2>
      <p>
        本协议可能会更新，重大变化会在网站上提前公告；继续使用即表示同意更新后的协议。你可以随时停止使用并申请注销账号。
      </p>

      <h2>七、法律适用</h2>
      <p>本协议适用中华人民共和国法律。发生争议先友好协商，协商不成的，提交运营者所在地有管辖权的人民法院解决。</p>

      <h2>八、联系我们</h2>
      <p>
        邮箱 <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>。
      </p>
    </LegalPage>
  );
}
