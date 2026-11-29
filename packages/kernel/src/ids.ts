import { v7 } from "uuid";

/** 按时间排序的 UUID v7：主键用它，插入时索引不会乱序。 */
export const newId = (): string => v7();

/** 外部传进来的 ID（网址、请求参数）先过这个，格式不对直接当作不存在，免得数据库报类型错误 */
export const isId = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
