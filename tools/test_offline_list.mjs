// The offline list must match the shipped files, or people without internet get old or missing files.
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
try { console.log(String(execFileSync(process.execPath, [fileURLToPath(new URL('./build_offline_list.mjs', import.meta.url)), '--check'])).trim()); } catch (e) { console.error(String(e.stdout)); process.exit(1); }
