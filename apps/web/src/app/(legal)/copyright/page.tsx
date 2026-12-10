import type { Metadata } from "next";
import { DocLink } from "@/components/legal/DocLink";
import { COPYRIGHT, GUIDELINES, legalMetadata, TERMS } from "@/components/legal/docs";
import { LegalNotice, LegalPage } from "@/components/legal/LegalPage";
import { CONTACT_EMAIL } from "@/components/site/links";

export const metadata: Metadata = legalMetadata(COPYRIGHT);

export default function CopyrightPage() {
  return (
    <LegalPage doc={COPYRIGHT}>
      <LegalNotice>
        <p>
          我们尊重知识产权。依据《中华人民共和国民法典》《信息网络传播权保护条例》等规定，权利人认为本站上的内容侵犯其著作权或其他知识产权的，可以按本页的流程通知我们；被投诉的发布者认为不构成侵权的，可以提交反通知。
        </p>
      </LegalNotice>

      <h2>一、提交侵权通知</h2>
      <p>
        请将书面通知发送至 <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        ，邮件标题注明「版权投诉」。通知应当包含以下内容：
      </p>
      <ol>
        <li>权利人的姓名或名称、联系方式和地址；由代理人提交的，还需提供授权委托书；</li>
        <li>被投诉内容的名称，以及它在本站的网址；</li>
        <li>
          构成侵权的初步证明材料，包括权属证明（如作品登记证书、首发链接、创作过程文件）和侵权情况说明（如与原作品的对比）；
        </li>
        <li>「本人保证通知内容真实，并对通知的真实性承担法律责任」的声明，以及权利人的签名或盖章。</li>
      </ol>
      <p>通知不完整的，我们会请你补充；补充完整之前，我们可能无法采取措施。</p>

      <h2>二、我们如何处理</h2>
      <ol>
        <li>收到合格的通知后，我们会及时对被投诉内容采取下架等必要措施，并将通知转送给发布者。</li>
        <li>处理结果会通过邮件告知权利人。</li>
      </ol>

      <h2>三、提交反通知</h2>
      <p>
        发布者认为被下架的内容不构成侵权的，可以向上述邮箱提交反通知，邮件标题注明「版权反通知」。反通知应当包含以下内容：
      </p>
      <ol>
        <li>发布者的姓名或名称、联系方式和地址，以及在本站的用户名；</li>
        <li>要求恢复的内容名称，以及它在本站的网址；</li>
        <li>不构成侵权的初步证明材料，如权属证明、原作者的授权文件、许可证依据；</li>
        <li>「本人保证反通知内容真实，并对反通知的真实性承担法律责任」的声明，以及签名或盖章。</li>
      </ol>
      <p>
        我们收到合格的反通知后，会将其转送给权利人，并告知其可以向有关部门投诉或者向人民法院起诉。权利人收到转送的反通知后
        15 日内，未通知我们已经投诉或者起诉的，我们将恢复被下架的内容。
      </p>

      <h2>四、错误通知的责任</h2>
      <p>
        <strong>因错误通知造成发布者或本站损害的，通知人应当依法承担侵权责任。</strong>
        反通知内容不实的，发布者同样应当承担相应的法律责任。
      </p>

      <h2>五、重复侵权</h2>
      <p>
        对经确认多次侵犯他人知识产权的账号，我们将依照
        <DocLink doc={TERMS} />和
        <DocLink doc={GUIDELINES} />
        封禁其账号。
      </p>
    </LegalPage>
  );
}
