// The VPNs added on the Network page.
// ponytail: kept for this visit, as the changes to the network Home.
import type { Vpn } from './vpn';

export const vpns: Vpn[] = $state([]);
let made = 0;
export const newId = () => `vpn-${++made}`;
