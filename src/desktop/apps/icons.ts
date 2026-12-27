// Yaru icon name → URL for the apps: the icons only apps draw, so the login does not load their addresses, then the shell's.
import { icon as shellIcon } from '../shell/panel-icons';

const files = import.meta.glob('./icons/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export const icon = (name: string): string => files[`./icons/${name}.svg`] ?? shellIcon(name);
