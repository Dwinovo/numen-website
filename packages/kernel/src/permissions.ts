/**
 * 权限是代码里的常量：哪个模块的功能需要什么权限，由那个模块自己声明。
 * 角色只是一组权限，存在数据库里，后台可以调整；代码里只检查权限，不检查角色。
 */
export interface PermissionDefinition {
  /** 形如 `resource.publish`：前半是对象，后半是动作 */
  key: string;
  description: string;
}

export const definePermissions = <const T extends Record<string, PermissionDefinition>>(defs: T): T => defs;

/**
 * 权限检查。由 identity 实现、组装入口注入，别的模块用它在用例里把关，
 * 不管调用方是网页、后台任务还是命令行，规矩都一样。
 */
export interface Authorizer {
  /** 没有这个权限就抛 forbidden */
  require(userId: string, permissionKey: string): Promise<void>;
}
