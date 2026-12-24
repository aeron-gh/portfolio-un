// The user's name and picture: the page's own, until Settings > System > Users changes them.
import type { Env } from '../env';
import { settings } from './settings.svelte';

type Account = Pick<Env, 'fullName' | 'avatar'>;
let page: Account = { fullName: '', avatar: '' };

export const setAccount = (env: Account): void => void (page = env);
export const realName = (): string => settings.realName ?? page.fullName;
export const userPicture = (): string => settings.avatar ?? page.avatar;
