// A page's icon, for the Settings list and the Overview's search.
import { icon } from '../../shell/panel-icons';
import type { Page } from './pages';

const icons = import.meta.glob('./icons/*-symbolic.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export const sym = (name: string): string => icons[`./icons/${name}.svg`] ?? icon(name);

/** Two of the icons are the shell's own files, and Ubuntu Desktop's has a name of its own. */
export const pageIcon = ({ icon: name }: Page): string =>
  icons[`./icons/org.gnome.Settings-${name}-symbolic.svg`] ?? icons[`./icons/${name}-symbolic.svg`] ?? icon(name === 'accessibility' ? 'org.gnome.Settings-accessibility-symbolic' : `${name}-symbolic`);
