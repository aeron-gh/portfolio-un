// The message a part of Wellbeing keeps: it changes its text and shows itself again (a resident Notification).
import type { Notice } from '../system/notifications';
import { announce, notifications, notify } from '../system/notifications.svelte';
import icon from '../apps/settings/icons/org.gnome.Settings-wellbeing-symbolic.svg?url';

/** `id` is the message told before, if it is still there. Returns the id of the one there now. */
export function tellAgain(id: string | null, n: Pick<Notice, 'app' | 'title' | 'body' | 'actions' | 'act'>): string {
  const old = notifications.list.find((m) => m.id === id);
  if (!old) return notify({ appName: 'Wellbeing', icon, ...n });
  Object.assign(old, n, { time: Date.now(), acknowledged: notifications.banner === old });
  if (!old.acknowledged && !notifications.queue.includes(old.id)) announce(old.id);
  return old.id;
}
