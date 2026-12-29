-- 更新日志去掉首尾空白再存（登记和改写时也一样），重跑时拿去比较才不会因为末尾的换行被当成更正
UPDATE "releases"."release" SET "changelog" = regexp_replace("changelog", '^\s+|\s+$', '', 'g') WHERE "changelog" ~ '^\s|\s$';
