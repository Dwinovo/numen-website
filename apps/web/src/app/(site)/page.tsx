import { Hero } from "@/components/home/Hero";
import { Faq, Finale } from "@/components/home/Sections";

/** 首页。不读 cookie 和请求头，构建时整页静态生成，交给 CDN 缓存 */
export default function HomePage() {
  return (
    <main>
      <Hero />
      <Finale />
      <Faq />
    </main>
  );
}
