import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";
import { CONTACT_EMAIL, QQ_GROUP } from "@/components/site/links";

export const metadata: Metadata = { title: "隐私政策 · 言出法随" };

export default function PrivacyPage() {
  return (
    <LegalPage title="隐私政策" effective="2026 年 12 月 1 日">
      <p>
        本政策说明言出法随（numenai.cn，以下简称「本站」）收集哪些个人信息、为什么收集、怎么保存和保护。
        浏览、搜索、下载不需要注册，也不收集能识别你身份的信息。
      </p>

      <h2>一、我们收集的信息</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>信息</th>
              <th>什么时候收集</th>
              <th>用来做什么</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>手机号</td>
              <td>注册时</td>
              <td>按国家网络实名要求验证身份；防止批量注册；一个手机号只能注册一个账号</td>
            </tr>
            <tr>
              <td>邮箱</td>
              <td>注册时</td>
              <td>登录、找回密码、发送账号相关通知</td>
            </tr>
            <tr>
              <td>用户名、显示名、简介</td>
              <td>注册和修改资料时</td>
              <td>在个人主页和你发布的内容旁边公开显示</td>
            </tr>
            <tr>
              <td>你发布的内容</td>
              <td>发布技能、人设、插件链接，发表评论，提交举报时</td>
              <td>审核后公开展示（举报内容只有审核员能看到）</td>
            </tr>
            <tr>
              <td>IP 地址、操作记录</td>
              <td>登录、发布、评论、举报等操作时</td>
              <td>防刷限频、安全审计，按法律要求留存操作日志</td>
            </tr>
            <tr>
              <td>下载计数用的 IP 摘要</td>
              <td>下载资源时</td>
              <td>同一访客一天只算一次下载；只存 IP 的单向摘要，24 小时后自动删除</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>密码只保存加密后的结果，我们看不到你的密码。本站不收集你的位置、通讯录、设备标识，也不做广告追踪。</p>

      <h2>二、Cookie</h2>
      <p>本站只用一个登录 Cookie 记住你的登录状态，不使用第三方统计或广告 Cookie。退出登录后这个 Cookie 即失效。</p>

      <h2>三、委托处理和第三方服务</h2>
      <p>为了提供服务，本站使用腾讯云的以下产品，相关信息会在腾讯云的服务器上处理：</p>
      <ul>
        <li>云服务器、对象存储：存放网站数据和资源文件；</li>
        <li>短信：向你的手机号发送验证码；</li>
        <li>邮件推送：向你的邮箱发送找回密码等邮件；</li>
        <li>EdgeOne：网站加速和安全防护（会经手访问请求和 IP 地址）。</li>
      </ul>
      <p>除此之外，本站不向任何第三方出售、出租或提供你的个人信息，法律法规要求或有权机关依法要求的除外。</p>

      <h2>四、保存期限和地点</h2>
      <ul>
        <li>所有信息都保存在中华人民共和国境内；</li>
        <li>账号信息在账号存续期间保存；注销账号后删除或匿名化，法律法规要求保留的除外；</li>
        <li>操作日志（含 IP 地址）按《网络安全法》等规定至少保存 6 个月；</li>
        <li>数据库每天备份，备份保留 14 天。</li>
      </ul>

      <h2>五、你的权利</h2>
      <p>
        你可以在个人主页查看自己公开的资料，删除自己发表的评论，撤回还在审核中的版本。需要查询、更正、删除个人信息或注销账号，
        可以通过下面的方式联系我们，我们会在 15 个工作日内处理。
      </p>

      <h2>六、未成年人</h2>
      <p>未满 14 周岁的未成年人请在监护人同意和指导下注册使用。</p>

      <h2>七、政策更新</h2>
      <p>本政策有重大变化时，我们会在网站上提前公告。继续使用即表示你同意更新后的政策。</p>

      <h2>八、联系我们</h2>
      <p>
        运营者：北流市炬行软件开发工作室（个体工商户），经营者伍万圣。联系邮箱：
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>；也可以在 QQ 群 {QQ_GROUP} 联系管理员。 另见
        <Link href="/terms">用户协议</Link>和<Link href="/guidelines">社区规范</Link>。
      </p>
    </LegalPage>
  );
}
