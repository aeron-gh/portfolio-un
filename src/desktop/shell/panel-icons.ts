// Icon name → URL for the shell's menus: the icons only they draw, so the login does not load their addresses, then the shell's.
import { icon as shellIcon } from '../icons';

const files = import.meta.glob('./icons/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export const icon = (name: string): string => files[`./icons/${name}.svg`] ?? shellIcon(name);
