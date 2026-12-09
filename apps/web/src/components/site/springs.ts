/**
 * 全站悬停、点按用的弹簧，和 site.css 的 --spring-hover 同一组参数：stiffness 400、damping 25、mass 1，回弹约 8%。
 * 给 Motion 用（CSS 那边用 --spring-hover），会稍微冲过头再弹回来。
 */
export const HOVER_SPRING = { type: "spring", stiffness: 400, damping: 25, mass: 1 } as const;
