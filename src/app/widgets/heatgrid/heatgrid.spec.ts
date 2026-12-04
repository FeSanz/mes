import { buildHeatGrid, normRules, paletteColor, ruleColor, textOn, HEAT_PALETTES, MAX_DAYS } from './heatgrid';

const iso = (y: number, m: number, d: number, h: number) => new Date(y, m - 1, d, h).toISOString();

describe('heatgrid', () => {
  it('paletteColor recorre las paradas', () => {
    expect(paletteColor(['#000000', '#ffffff'], 0)).toBe('#000000');
    expect(paletteColor(['#000000', '#ffffff'], 1)).toBe('#ffffff');
    expect(paletteColor(['#000000', '#ffffff'], 0.5)).toBe('#808080');
    expect(paletteColor(['#000000', '#ffffff'], 7)).toBe('#ffffff');
  });

  it('textOn elige texto legible', () => {
    expect(textOn('#ffffff')).toBe('#1f2937');
    expect(textOn('#1b3a8a')).toBe('#ffffff');
  });

  it('arma un renglón por día con 24 celdas y escala automática', () => {
    const start = new Date(2026, 11, 1, 0), end = new Date(2026, 11, 3, 12);
    const g = buildHeatGrid([
      { value: 10, time: iso(2026, 12, 1, 8) },
      { value: '30', time: iso(2026, 12, 2, 14) },
      { value: 'x', time: iso(2026, 12, 2, 15) },
    ], start, end, { now: end });
    expect(g.rows.length).toBe(3);
    expect(g.rows.every(r => r.cells.length === 24)).toBeTrue();
    expect(g.count).toBe(2);
    expect([g.min, g.max]).toEqual([10, 30]);
    expect(g.rows[0].cells[8].color).toBe(HEAT_PALETTES['calor'].stops[0]);
    expect(g.rows[1].cells[14].color).toBe(HEAT_PALETTES['calor'].stops[3]);
    expect(g.rows[0].cells[9].value).toBeNull();
    expect(g.rows[0].cells[9].future).toBeFalse();
    expect(g.rows[2].cells[20].future).toBeTrue();
  });

  it('respeta escala fija y limita a 31 días', () => {
    const g = buildHeatGrid([{ value: 50, time: iso(2026, 12, 3, 1) }], new Date(2026, 9, 1), new Date(2026, 11, 3, 5),
      { min: 0, max: 100, palette: 'frio' });
    expect(g.rows.length).toBe(MAX_DAYS);
    expect([g.min, g.max]).toEqual([0, 100]);
    expect(g.rows[MAX_DAYS - 1].cells[1].color).toBe(paletteColor(HEAT_PALETTES['frio'].stops, 0.5));
  });
  it('reglas: color por rango, fuera de rango usa la regla más cercana', () => {
    const rules = normRules([{ from: 50, to: 100, color: '#ff0000' }, { from: 0, to: 50, color: '#00ff00' }, { from: 1, to: 2, color: 'rojo' }]);
    expect(rules.length).toBe(2);
    expect(ruleColor(rules, 10)).toBe('#00ff00');
    expect(ruleColor(rules, 50)).toBe('#ff0000');
    expect(ruleColor(rules, 100)).toBe('#ff0000');
    expect(ruleColor(rules, -5)).toBe('#00ff00');
    expect(ruleColor(rules, 500)).toBe('#ff0000');
  });
});
