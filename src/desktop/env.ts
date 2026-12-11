// Data the page hands to the desktop (besides the file system seed).
import type { CatalogApp } from './apps/app-center/catalog';

export type Env = {
  fullName: string;
  avatar: string;
  wallpaperLight: string;
  wallpaperDark: string;
  placeholders: { light: string; dark: string };
  catalog: CatalogApp[];
};

let shared: Env | undefined;
/** Desktop shares the page's data once, so an app opened later can read it. */
export const shareEnv = (env: Env) => void (shared = env);
export const pageEnv = (): Env => {
  if (!shared) throw new Error('shareEnv() has not run');
  return shared;
};
