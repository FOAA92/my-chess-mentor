// Run the app's own Maia-3 (js/maia.js) under node, for build scripts and tests.
import fs from 'fs'; import vm from 'vm'; import { fileURLToPath } from 'url';
export const ROOT = fileURLToPath(new URL('../', import.meta.url));
if (!globalThis.Chess) vm.runInThisContext(fs.readFileSync(ROOT + 'vendor/chess.js', 'utf8') + '\nglobalThis.Chess = Chess;');
globalThis.location ||= { href: 'file://' + ROOT };
const net = globalThis.fetch;
globalThis.fetch = async (u, o) => (/^(vendor|data)\//.test(u) ? new Response(fs.readFileSync(ROOT + u)) : net(u, o));
export async function loadMaia() { const { Maia } = await import('../js/maia.js'); return new Maia().load(); }
