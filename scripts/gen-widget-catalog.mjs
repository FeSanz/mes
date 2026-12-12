// Genera el catálogo de widgets para el conector MCP del backend (2026-12-12).
// Sale del mismo registro que usa la app: tipos permitidos a la IA, campos simples, rangos, presets
// y los parámetros por defecto de cada tipo (createDraft). Uso:
//   node scripts/gen-widget-catalog.mjs ../iot-services-rd/services/ai/widget_catalog.json
import { build } from 'esbuild';
import { readFileSync, readdirSync, writeFileSync, rmSync } from 'fs';
import { pathToFileURL } from 'url';
import path from 'path';

const out = process.argv[2];
if (!out) { console.error('Falta la ruta de salida'); process.exit(1); }
const entry = `
import { aiCatalog } from './src/app/widgets/dashboard-ai';
import { createDraft } from './src/app/widgets/widget-config';
import { getWidgetDefinition } from './src/app/widgets/widget-registry';
export function catalogo() {
  return aiCatalog().map(c => {
    const d = createDraft(c.type, [], 0);
    const p = { ...d.params };
    delete p.sensors; delete p.machine_id; delete p.machine_name;
    if (c.type !== 'heatmap' && c.type !== 'heatgrid') delete p.rules;
    const def = getWidgetDefinition(c.type);
    const presetParams = Object.fromEntries((def?.presets || []).map(x => [x.id, { label: x.label, params: x.params }]));
    return { ...c, defaultDateRange: def?.dateRangeOptions ? d.dateRange : 'last7days', defaults: p, presetParams };
  });
}`;
const tmp = path.resolve('scripts/.widget-catalog.bundle.mjs');
const STUBS = /^(@angular|@ionic|ionicons|ng-apexcharts|apexcharts|leaflet|primeng|@primeng|@capacitor|@capawesome|rxjs|jspdf|html2canvas|xlsx|angular-resizable-element|ngx-[a-z-]+|swiper|chart\.js|@ngx-[a-z-]+)(\/.*)?$/;
// Nombres que la app importa de cada librería sustituida
const names = new Map();
const walk = d => readdirSync(d, { withFileTypes: true }).forEach(e => {
  const f = path.join(d, e.name);
  if (e.isDirectory()) return ['node_modules', 'www', 'android', 'ios', '.angular', '.git'].includes(e.name) ? null : walk(f);
  if (!f.endsWith('.ts')) return;
  for (const m of readFileSync(f, 'utf8').matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)) {
    if (!STUBS.test(m[2])) continue;
    const set = names.get(m[2]) || new Set(); names.set(m[2], set);
    m[1].split(',').map(x => x.trim().split(/\s+as\s+/)[0].replace(/^type\s+/, '')).filter(x => /^[A-Za-z_$][\w$]*$/.test(x) && x !== 'default').forEach(x => set.add(x));
  }
});
walk('.');
await build({
  stdin: { contents: entry, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, platform: 'node', format: 'esm', outfile: tmp, logLevel: 'error',
  tsconfig: 'tsconfig.json',
  // Las librerías de pantalla no hacen falta para leer el registro: se sustituyen por un objeto que acepta todo
  plugins: [{ name: 'stub', setup(b) {
    b.onResolve({ filter: STUBS }, a => ({ path: a.path, namespace: 'stub' }));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, a => ({
      contents: 'const f = function () { return p; }; const p = new Proxy(f, { get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : p), apply: () => p, construct: () => p });\n'
        + 'export default p;\n' + [...(names.get(a.path) || [])].map(n => `export const ${n} = p;`).join('\n'),
      loader: 'js' }));
  } }],
});
const { catalogo } = await import(pathToFileURL(tmp).href);
rmSync(tmp, { force: true });
const data = catalogo();
writeFileSync(out, JSON.stringify({ generated: new Date().toISOString().slice(0, 10), widgets: data }, null, 1) + '\n');
console.log(`${data.length} tipos → ${out}`);
