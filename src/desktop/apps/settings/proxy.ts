// The rules of gnome-control-center 50.3's cc-net-proxy-page.c. Pure (unit-tested).
export const isOn = (mode: string) => mode === 'auto' || mode === 'manual';

/** The Proxy row's text. */
export const proxyText = (mode: string) => (mode === 'auto' ? 'Automatic' : mode === 'manual' ? 'Manual' : 'Off');

/** set_ignore_hosts: commas and spaces both part the hosts. */
export const hostList = (text: string) => text.split(/[, ]/).filter(Boolean).join(', ');
