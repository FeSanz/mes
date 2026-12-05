/**
 * Fórmulas de sensores en el editor de Dispositivos (2026-12-04).
 * El texto de la fórmula es la fuente de verdad (se guarda en mes_sensors.formula y lo evalúa el backend, lib/formula.js).
 * Aquí: partirla en bloques para arrastrar, volver a texto, catálogo de funciones y el identificador (variable) del sensor.
 */

/** Identificador del sensor en el dispositivo: minúsculas, sin acentos, solo a-z 0-9 _. */
export function slugVar(name: any): string {
  let s = String(name ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40).replace(/_+$/, '');
  if (/^[0-9]/.test(s)) s = 's_' + s;
  return s;
}
/** Mientras se escribe la variable a mano: mismo alfabeto, sin recortar el guion bajo final. */
export function cleanVarInput(v: any): string {
  return String(v ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9_]+/g, '_').slice(0, 40);
}
/** Variable libre: `base`, `base_2`, `base_3`… */
export function uniqueVar(base: string, taken: string[]): string {
  if (!base) return base;
  const set = new Set(taken.filter(Boolean));
  if (!set.has(base)) return base;
  for (let i = 2; i < 1000; i++) if (!set.has(`${base}_${i}`)) return `${base}_${i}`;
  return base;
}

export type TokenType = 'value' | 'var' | 'num' | 'op' | 'fn' | 'paren' | 'sep';
export interface FormulaToken { id: string; type: TokenType; value: string; }

const VALUE_WORDS = new Set(['sensor_value', 'x', 'valor', 'X']);
const PREV_WORDS = new Set(['prev', 'anterior']);
const WORD_OPS = new Set(['and', 'or', 'not', 'xor', 'mod']);
const CONSTS = new Set(['pi', 'e', 'true', 'false']);
let seq = 0;
const tok = (type: TokenType, value: string): FormulaToken => ({ id: 't' + (++seq), type, value });

/** Texto → bloques. Lo que no se reconoce queda como bloque de texto (operador) para no perder nada. */
export function tokenizeFormula(text: any): FormulaToken[] {
  const src = String(text ?? '');
  const re = /\d+(?:\.\d+)?(?:e[-+]?\d+)?|[A-Za-z_][A-Za-z0-9_]*|>=|<=|==|!=|[-+*/^%()<>,?:]|\S/gi;
  const out: FormulaToken[] = [];
  const parts = src.match(re) || [];
  parts.forEach((p, i) => {
    if (/^\d/.test(p)) out.push(tok('num', p));
    else if (/^[A-Za-z_]/.test(p)) {
      if (parts[i + 1] === '(' && !WORD_OPS.has(p)) out.push(tok('fn', p));
      else if (WORD_OPS.has(p)) out.push(tok('op', p));
      else if (VALUE_WORDS.has(p)) out.push(tok('value', 'sensor_value'));
      else out.push(tok('var', p));
    }
    else if (p === '(' || p === ')') out.push(tok('paren', p));
    else if (p === ',') out.push(tok('sep', p));
    else out.push(tok('op', p));
  });
  return out;
}

/** Bloques → texto legible: `map(sensor_value, 0, 1023, 0, 100) + 2`. */
export function tokensToFormula(tokens: FormulaToken[]): string {
  let s = '';
  tokens.forEach((t, i) => {
    const prev = tokens[i - 1];
    const noSpaceBefore = !prev || prev.value === '(' || t.value === ')' || t.value === ',' || (t.value === '(' && prev.type === 'fn');
    s += (noSpaceBefore ? '' : ' ') + t.value;
  });
  return s.trim();
}

/** Texto corto del bloque. */
export function tokenLabel(t: FormulaToken): string {
  if (t.type === 'value') return 'Valor';
  if (t.type === 'var' && PREV_WORDS.has(t.value)) return 'Anterior';
  if (t.type === 'op') return ({ '*': '×', '/': '÷', '-': '−', '>=': '≥', '<=': '≤', '!=': '≠', and: 'y', or: 'o', not: 'no' } as any)[t.value] ?? t.value;
  return t.value;
}

/** Variables de otros sensores que usa la fórmula. */
export function formulaVars(text: any): string[] {
  return [...new Set(tokenizeFormula(text).filter(t => t.type === 'var' && !PREV_WORDS.has(t.value) && !CONSTS.has(t.value)).map(t => t.value))];
}

export interface FormulaFn { name: string; label: string; hint: string; insert: string; group: string; }
const F = (group: string, name: string, label: string, insert: string, hint: string): FormulaFn => ({ group, name, label, insert, hint });

/** Mismas funciones que lib/formula.js del backend. `insert` es lo que se agrega (x = valor del sensor). */
export const FORMULA_FUNCTIONS: FormulaFn[] = [
  F('Escala', 'map', 'Reescalar', 'map(sensor_value, 0, 1023, 0, 100)', 'Pasa de un rango de entrada a uno de salida: map(valor, entMin, entMax, salMin, salMax)'),
  F('Escala', 'scale', 'Factor + offset', 'scale(sensor_value, 1, 0)', 'valor × factor + offset'),
  F('Escala', 'ma2range', '4–20 mA a rango', 'ma2range(sensor_value, 0, 100)', 'Lazo de 4–20 mA a unidades: ma2range(mA, mín, máx)'),
  F('Escala', 'ma2pct', '4–20 mA a %', 'ma2pct(sensor_value)', 'Lazo de 4–20 mA a 0–100 %'),
  F('Escala', 'v2range', 'Voltaje a rango', 'v2range(sensor_value, 10, 0, 100)', 'Señal de 0–Vmáx a unidades: v2range(V, Vmáx, mín, máx)'),
  F('Límites', 'clamp', 'Limitar', 'clamp(sensor_value, 0, 100)', 'No deja salir el valor del rango'),
  F('Límites', 'min', 'Mínimo', 'min(sensor_value, 100)', 'El menor de los valores'),
  F('Límites', 'max', 'Máximo', 'max(sensor_value, 0)', 'El mayor de los valores'),
  F('Límites', 'deadband', 'Banda muerta', 'deadband(sensor_value, prev, 0.5)', 'Si cambió menos que la banda, conserva el valor anterior'),
  F('Redondeo', 'rnd', 'Redondear', 'rnd(sensor_value, 2)', 'Redondea a N decimales'),
  F('Redondeo', 'floor', 'Hacia abajo', 'floor(sensor_value)', 'Entero inferior'),
  F('Redondeo', 'ceil', 'Hacia arriba', 'ceil(sensor_value)', 'Entero superior'),
  F('Redondeo', 'abs', 'Absoluto', 'abs(sensor_value)', 'Sin signo'),
  F('Lógica', 'iff', 'Si… entonces', 'iff(sensor_value > 0, 1, 0)', 'iff(condición, si se cumple, si no)'),
  F('Lógica', 'between', 'Entre', 'between(sensor_value, 0, 100)', '1 si está dentro del rango, 0 si no'),
  F('Lógica', 'bit', 'Bit', 'bit(sensor_value, 0)', 'Bit N de un entero (entradas digitales empaquetadas)'),
  F('Matemáticas', 'sqrt', 'Raíz', 'sqrt(sensor_value)', 'Raíz cuadrada'),
  F('Matemáticas', 'pow', 'Potencia', 'pow(sensor_value, 2)', 'valor elevado a N'),
  F('Matemáticas', 'log10', 'Log 10', 'log10(sensor_value)', 'Logaritmo base 10'),
  F('Matemáticas', 'log', 'Log natural', 'log(sensor_value)', 'Logaritmo natural'),
  F('Matemáticas', 'exp', 'Exponencial', 'exp(sensor_value)', 'e elevado al valor'),
  F('Matemáticas', 'sin', 'Seno', 'sin(sensor_value)', 'Seno (radianes)'),
  F('Matemáticas', 'cos', 'Coseno', 'cos(sensor_value)', 'Coseno (radianes)'),
  F('Unidades', 'c2f', '°C a °F', 'c2f(sensor_value)', 'Celsius a Fahrenheit'),
  F('Unidades', 'f2c', '°F a °C', 'f2c(sensor_value)', 'Fahrenheit a Celsius'),
  F('Unidades', 'c2k', '°C a K', 'c2k(sensor_value)', 'Celsius a Kelvin'),
  F('Unidades', 'psi2bar', 'psi a bar', 'psi2bar(sensor_value)', 'psi a bar'),
  F('Unidades', 'bar2psi', 'bar a psi', 'bar2psi(sensor_value)', 'bar a psi'),
  F('Unidades', 'kpa2psi', 'kPa a psi', 'kpa2psi(sensor_value)', 'kPa a psi'),
  F('Unidades', 'psi2kpa', 'psi a kPa', 'psi2kpa(sensor_value)', 'psi a kPa'),
  F('Unidades', 'in2mm', 'in a mm', 'in2mm(sensor_value)', 'Pulgadas a milímetros'),
  F('Unidades', 'mm2in', 'mm a in', 'mm2in(sensor_value)', 'Milímetros a pulgadas'),
  F('Unidades', 'gal2l', 'gal a L', 'gal2l(sensor_value)', 'Galones a litros'),
  F('Unidades', 'l2gal', 'L a gal', 'l2gal(sensor_value)', 'Litros a galones'),
  F('Unidades', 'lb2kg', 'lb a kg', 'lb2kg(sensor_value)', 'Libras a kilogramos'),
  F('Unidades', 'kg2lb', 'kg a lb', 'kg2lb(sensor_value)', 'Kilogramos a libras'),
  F('Unidades', 'hp2kw', 'HP a kW', 'hp2kw(sensor_value)', 'Caballos de fuerza a kW'),
  F('Unidades', 'kw2hp', 'kW a HP', 'kw2hp(sensor_value)', 'kW a caballos de fuerza'),
];
export const FORMULA_FN_GROUPS: string[] = [...new Set(FORMULA_FUNCTIONS.map(f => f.group))];
export const FORMULA_OPERATORS: { v: string; l: string; hint: string }[] = [
  { v: '+', l: '+', hint: 'Suma' }, { v: '-', l: '−', hint: 'Resta' }, { v: '*', l: '×', hint: 'Multiplica' }, { v: '/', l: '÷', hint: 'Divide' },
  { v: '^', l: '^', hint: 'Potencia' }, { v: '%', l: '%', hint: 'Residuo' }, { v: '(', l: '(', hint: 'Abre paréntesis' }, { v: ')', l: ')', hint: 'Cierra paréntesis' },
  { v: ',', l: ',', hint: 'Separa argumentos' }, { v: '>', l: '>', hint: 'Mayor que' }, { v: '<', l: '<', hint: 'Menor que' }, { v: '>=', l: '≥', hint: 'Mayor o igual' },
  { v: '<=', l: '≤', hint: 'Menor o igual' }, { v: '==', l: '=', hint: 'Igual' }, { v: 'and', l: 'y', hint: 'Ambas condiciones' }, { v: 'or', l: 'o', hint: 'Alguna condición' },
];

/** Sensores de un dispositivo para exportar / importar (sin ids ni datos). */
export interface SensorExport { name: string; var: string; icon: string; formula: string; formula_enabled: boolean; color?: string | null; }
export function exportSensors(sensors: any[]): SensorExport[] {
  return (sensors || []).map(s => ({
    name: s.sensor_name || '', var: s.sensor_var || '', icon: s.sensor_icon || 'help-outline',
    formula: s.formula || '', formula_enabled: !!s.formula && s.formula_enabled !== false, color: s.sensor_color || null,
  }));
}
/** Lee un JSON exportado (lista o `{ sensors: [] }`); ignora lo que no tenga nombre ni variable. */
export function parseSensorImport(json: string): SensorExport[] {
  let data: any;
  try { data = JSON.parse(json); } catch { throw new Error('El archivo no es un JSON válido'); }
  const list = Array.isArray(data) ? data : Array.isArray(data?.sensors) ? data.sensors : null;
  if (!list) throw new Error('No se encontró la lista de sensores');
  return list.map((s: any) => {
    const name = String(s?.name ?? s?.sensor_name ?? '').trim().slice(0, 80);
    const v = cleanVarInput(s?.var ?? s?.sensor_var ?? '') || slugVar(name);
    return { name: name || v, var: v, icon: String(s?.icon ?? s?.sensor_icon ?? 'help-outline'), formula: String(s?.formula ?? '').slice(0, 500), formula_enabled: s?.formula_enabled !== false,
      color: /^#[0-9a-f]{3,8}$/i.test(String(s?.color ?? '')) ? String(s.color) : null };
  }).filter((s: SensorExport) => s.var);
}

// =====================================================================================
// Reglas de calculadora (2026-12-04): la fórmula se revisa mientras se arma, antes de probarla en el servidor.
// =====================================================================================
export interface FormulaIssue { message: string; index: number; }

/** Argumentos [mín, máx] por función; las que no están aquí toman los de su ejemplo (`insert`). */
const FN_ARGS: Record<string, [number, number]> = {
  scale: [2, 3], rnd: [1, 2], log: [1, 2], min: [2, 20], max: [2, 20], round: [1, 2], pow: [2, 2],
};
export function fnArgs(name: string): [number, number] | null {
  if (FN_ARGS[name]) return FN_ARGS[name];
  const f = FORMULA_FUNCTIONS.find(x => x.name === name);
  if (!f) return null;
  const n = f.insert.split(',').length;
  return [n, n];
}
const UNARY = new Set(['-', '+', 'not']);
const KNOWN_WORDS = new Set([...CONSTS, ...PREV_WORDS, 'PI', 'E', 'tau', 'phi', 'Infinity']);

/**
 * Revisa la estructura de la fórmula. Devuelve el primer problema (con el índice del bloque) o null.
 *   partial: true → se está escribiendo: se tolera que falte cerrar paréntesis o el último valor.
 *   vars → variables de otros sensores que existen (si se pasa, las demás se marcan como desconocidas).
 */
export function checkFormula(tokens: FormulaToken[], opts: { partial?: boolean; vars?: string[] } = {}): FormulaIssue | null {
  interface Frame { fn: string | null; args: number; parts: number; groups: number; at: number; }
  const stack: Frame[] = [];
  const top = (): Frame | undefined => stack[stack.length - 1];
  let expectOperand = true;
  let pendingFn: string | null = null;
  const name = (t: FormulaToken) => tokenLabel(t);
  const bump = () => { const f = top(); if (f) f.parts++; };

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i], prev = tokens[i - 1];
    if (pendingFn && t.value !== '(') return { index: i, message: `Después de ${pendingFn} va un paréntesis` };
    switch (t.type) {
      case 'num': case 'value': case 'var':
        if (!expectOperand) return { index: i, message: `Falta un operador antes de «${name(t)}»` };
        if (t.type === 'var' && opts.vars && !KNOWN_WORDS.has(t.value) && !opts.vars.includes(t.value)) return { index: i, message: `Variable desconocida: ${t.value}` };
        expectOperand = false; bump();
        break;
      case 'fn':
        if (!expectOperand) return { index: i, message: `Falta un operador antes de ${t.value}` };
        pendingFn = t.value;
        break;
      case 'paren':
        if (t.value === '(') {
          if (!pendingFn && !expectOperand) return { index: i, message: 'Falta un operador antes del paréntesis' };
          stack.push({ fn: pendingFn, args: 1, parts: 0, groups: 0, at: i });
          pendingFn = null; expectOperand = true;
        } else {
          const f = top();
          if (!f) return { index: i, message: 'Sobra un paréntesis de cierre' };
          if (expectOperand) return { index: i, message: prev?.value === '(' ? 'Paréntesis vacío: falta un valor' : prev?.type === 'sep' ? 'Falta un valor después de la coma' : 'Falta un valor antes de cerrar el paréntesis' };
          if (f.parts === 1 && f.groups === 1 && f.args === 1) return { index: i, message: 'Paréntesis doble: sobra un par' };
          if (f.fn) {
            const lim = fnArgs(f.fn);
            if (lim && (f.args < lim[0] || f.args > lim[1])) {
              return { index: f.at - 1, message: `${f.fn} lleva ${lim[0] === lim[1] ? lim[0] : `de ${lim[0]} a ${lim[1]}`} ${lim[1] === 1 ? 'valor' : 'valores'} y tiene ${f.args}` };
            }
          }
          const wasPlain = !f.fn;
          stack.pop();
          expectOperand = false;
          const outer = top();
          if (outer) { outer.parts++; if (wasPlain) outer.groups++; }
        }
        break;
      case 'sep': {
        const f = top();
        if (!f || !f.fn) return { index: i, message: 'La coma solo separa valores dentro de una función' };
        if (expectOperand) return { index: i, message: 'Falta un valor antes de la coma' };
        f.args++; f.parts = 0; f.groups = 0; expectOperand = true;
        break;
      }
      default: // operador
        if (expectOperand) {
          const prevIsUnary = prev?.type === 'op' && UNARY.has(prev.value) && (i < 2 || tokens[i - 2].type === 'op' || tokens[i - 2].value === '(' || tokens[i - 2].type === 'sep');
          if (!UNARY.has(t.value) || prevIsUnary) {
            return { index: i, message: !prev ? 'No puede empezar con un operador' : prev.type === 'op' ? 'Dos operadores seguidos' : `Falta un valor antes de «${name(t)}»` };
          }
        } else { expectOperand = true; }
        bump();
    }
  }
  if (opts.partial) return null;
  if (pendingFn) return { index: tokens.length - 1, message: `Después de ${pendingFn} va un paréntesis` };
  if (tokens.length && expectOperand) return { index: tokens.length - 1, message: 'Falta un valor al final' };
  if (stack.length) return { index: stack[stack.length - 1].at, message: stack.length === 1 ? 'Falta cerrar un paréntesis' : `Faltan cerrar ${stack.length} paréntesis` };
  return null;
}
