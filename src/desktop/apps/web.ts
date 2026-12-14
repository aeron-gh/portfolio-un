// Web addresses open in Firefox, Ubuntu's default browser (ubuntu-mimeapps.list: x-scheme-handler/https).
import { appById } from './registry';

export function openUrl(url: string): void {
  void appById('firefox').open?.(url);
}
