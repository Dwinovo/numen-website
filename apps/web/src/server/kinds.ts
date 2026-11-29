import type { ResourceKind } from "@numen/catalog";
import { RESOURCE_KINDS } from "@numen/composition/content";

/**
 * 资源类型是静态配置，不碰数据库，也不经过 container：
 * 页头页脚、生成路由在构建时也能用，不会把数据库连接带进每个页面。
 */
export const kindBySegment = (segment: string): ResourceKind | undefined => RESOURCE_KINDS.byPathSegment(segment);
export const allKinds = () => RESOURCE_KINDS.all();
export const kindByKey = (key: string): ResourceKind | undefined => RESOURCE_KINDS.all().find((k) => k.key === key);
