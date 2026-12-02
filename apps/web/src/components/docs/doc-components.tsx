import type { MDXComponents } from "mdx/types";

/**
 * 文档正文（MDX）里能直接用的组件：在这里登记一次，所有文档页都能写 <名字 ... />。
 * 只放展示用的组件；组件要的数据（链接地址、群号……）从站点配置里取，不写在正文里，改一处就全站生效。
 * 正文用了没登记的组件，编译时报错（测试和构建都会失败）。
 */
export const DOC_COMPONENTS: MDXComponents = {};
