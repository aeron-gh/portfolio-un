// The list under the address bar and the search engine button's panel, one lazy file
import Engines from './Engines.svelte';

export { autofill, ENGINES, LOCAL, suggest } from './engines';
export { default as Results } from './Results.svelte';

export default { engines: Engines };
