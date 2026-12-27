// What asks for a password: the actions of polkit, and an account that signs in to its realm.
export type Action = 'users' | 'remote-login' | 'ssh' | 'interfaces' | 'color' | 'realm';
/** auth_admin_keep: the right lasts five minutes. */
const KEEP = 5 * 60_000;

export const polkit: { asking: Action | null; allowed: Partial<Record<Action, boolean>> } = $state({ asking: null, allowed: {} });
let settle: (ok: boolean) => void = () => {};
let timers: ReturnType<typeof setTimeout>[] = [];

export function authorize(action: Action): Promise<boolean> {
  if (polkit.allowed[action]) return Promise.resolve(true);
  answer(false);
  polkit.asking = action;
  return new Promise((resolve) => (settle = resolve));
}

export function answer(ok: boolean): void {
  const action = polkit.asking;
  if (!action) return;
  polkit.asking = null;
  if (ok && action !== 'realm') {
    polkit.allowed[action] = true;
    timers.push(setTimeout(() => (polkit.allowed[action] = false), KEEP));
  }
  settle(ok);
}

/** The rights belong to the program that asked, so they end with it. */
export function forget(): void {
  answer(false);
  timers.forEach(clearTimeout);
  timers = [];
  polkit.allowed = {};
}
