// LV3_MODIFIER and COMPOSE_MODIFIER in cc-keyboard-panel.c. Each option is xkb's name for it.
export type SpecialKey = 'lv3' | 'compose';

export const SPECIAL_KEYS: Record<SpecialKey, { title: string; label: string; unset: string; subtitle?: string; options: Record<string, string> }> = {
  lv3: {
    title: 'Alternate Characters Key',
    label: 'Layout Default', // on: no key is chosen
    unset: 'Default',
    subtitle: 'Right Alt',
    options: {
      'lv3:ralt_alt': 'None', 'lv3:lalt_switch': 'Left Alt', 'lv3:ralt_switch': 'Right Alt', 'lv3:lwin_switch': 'Left Super',
      'lv3:rwin_switch': 'Right Super', 'lv3:menu_switch': 'Menu key', 'lv3:switch': 'Right Ctrl',
    },
  },
  compose: {
    title: 'Compose Key',
    label: 'Compose Key',
    unset: 'Disabled',
    options: {
      'compose:ralt': 'Right Alt', 'compose:lwin': 'Left Super', 'compose:rwin': 'Right Super', 'compose:menu': 'Menu key', 'compose:lctrl': 'Left Ctrl',
      'compose:rctrl': 'Right Ctrl', 'compose:caps': 'Caps Lock', 'compose:sclk': 'Scroll Lock', 'compose:prsc': 'Print Screen', 'compose:ins': 'Insert',
    },
  },
};
