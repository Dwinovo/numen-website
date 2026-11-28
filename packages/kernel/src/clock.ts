/** 时间来源做成接口，测试里可以拨动时间。 */
export interface Clock {
  now(): Date;
}

export const systemClock: Clock = { now: () => new Date() };
