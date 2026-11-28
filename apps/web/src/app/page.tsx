import { Features } from "@/components/home/Features";
import { Hero } from "@/components/home/Hero";
import { QuickStart } from "@/components/home/QuickStart";
import { Closing, Community, Compat, Faq, Languages, Plugins, Sayings, Skills } from "@/components/home/Sections";

/** 首页。不读 cookie 和请求头，构建时整页静态生成，交给 CDN 缓存 */
export default function HomePage() {
  return (
    <main>
      <Hero />
      <QuickStart />
      <Features />
      <Skills />
      <Plugins />
      <Community />
      <Sayings />
      <Languages />
      <Compat />
      <Faq />
      <Closing />
    </main>
  );
}
