import type { AppIdentity } from './shortcut';

export const appIdentity = (): AppIdentity | null => null;
export const installShortcut = async (_app: AppIdentity): Promise<void> => {};
