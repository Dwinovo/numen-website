import { v7 } from "uuid";

/** 按时间排序的 UUID v7：主键用它，插入时索引不会乱序。 */
export const newId = (): string => v7();
