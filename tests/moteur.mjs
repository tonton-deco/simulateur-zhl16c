/* Charge source/moteur.js, script classique, tel que l'appli l'exécute. */
import { readFileSync } from 'node:fs';
const code = readFileSync(process.env.MOTEUR || new URL('../source/moteur.js', import.meta.url), 'utf8');
const module = { exports: {} };
new Function('module', code)(module);
export default module.exports;
