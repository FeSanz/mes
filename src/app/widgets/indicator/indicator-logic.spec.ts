import {
  arcPath, colorFor, formatValue, gaugeAngle, niceTicks, ratio, readIndicator, staleText, trendOf, zoneOf, zoneSegments, ZONE_COLORS,
} from './indicator-logic';

describe('indicator-logic', () => {
  it('lee los parámetros de los widgets anteriores', () => {
    const g = readIndicator({ widgetType: 'gauge', sensors: [{ min: '0', max: '100', minColor: '#000000', maxColor: '#ffffff', uom: '%' }] });
    expect(g.kind).toBe('arc');
    expect(g.colorMode).toBe('gradient');
    expect(g.uom).toBe('%');
    expect(readIndicator({ widgetType: 'watertank' }).kind).toBe('tank');
    expect(readIndicator({ widgetType: 'progressbar', sensors: [{ target: '80' }] }).target).toBe(80);
    expect(readIndicator({ widgetType: 'indicator', variant: 'thermo' }).kind).toBe('thermo');
    const inv = readIndicator({ sensors: [{ min: 50, max: 10 }] });
    expect([inv.min, inv.max]).toEqual([10, 50]);
    expect(readIndicator({ sensors: [{ min: 5, max: 5 }] }).max).toBe(6);
    expect(readIndicator({}).animate).toBeTrue();
    expect(readIndicator({ animate: 'N' }).animate).toBeFalse();
  });

  it('colores por zonas o degradado', () => {
    const z = readIndicator({ colorMode: 'zones', lowLimit: 20, highLimit: 80 });
    expect(colorFor(10, z)).toBe(ZONE_COLORS.low);
    expect(colorFor(50, z)).toBe(ZONE_COLORS.ok);
    expect(colorFor(90, z)).toBe(ZONE_COLORS.high);
    expect(zoneOf(50, readIndicator({}))).toBeNull();
    // "zonas" sin límites = degradado
    expect(readIndicator({ colorMode: 'zones' }).colorMode).toBe('gradient');
    const g = readIndicator({ sensors: [{ min: 0, max: 100, minColor: '#000000', maxColor: '#ffffff' }] });
    expect(colorFor(0, g)).toBe('#000000');
    expect(colorFor(100, g)).toBe('#ffffff');
    expect(zoneSegments(z).map(s => s.color)).toEqual([ZONE_COLORS.low, ZONE_COLORS.ok, ZONE_COLORS.high]);
  });

  it('escala con marcas redondas que incluye mínimo y máximo', () => {
    expect(niceTicks(0, 100)).toEqual([0, 20, 40, 60, 80, 100]);
    const t = niceTicks(-10, 45);
    expect(t[0]).toBe(-10);
    expect(t[t.length - 1]).toBe(45);
    expect(t.length).toBeLessThanOrEqual(8);
  });

  it('posición, ángulo y arco', () => {
    const c = readIndicator({ sensors: [{ min: 0, max: 200 }] });
    expect(ratio(50, c)).toBe(0.25);
    expect(ratio(500, c)).toBe(1);
    expect(gaugeAngle(0)).toBe(-120);
    expect(gaugeAngle(1)).toBe(120);
    expect(arcPath(100, 100, 50, -120, 120)).toContain(' 0 1 1 ');
  });

  it('formato, tendencia y lectura vieja', () => {
    expect(formatValue(34, 1)).toBe('34.0');
    expect(formatValue(null, 1)).toBe('—');
    const c = readIndicator({});
    expect(trendOf(10, 20, c)).toBe('up');
    expect(trendOf(20, 10, c)).toBe('down');
    expect(trendOf(20, 20.1, c)).toBe('flat');
    expect(trendOf(null, 20, c)).toBeNull();
    const now = Date.parse('2026-12-03T12:00:00Z');
    expect(staleText('2026-12-03T11:55:00Z', now, 10)).toBeNull();
    expect(staleText('2026-12-03T11:30:00Z', now, 10)).toBe('Sin datos hace 30 min');
    expect(staleText('2026-12-01T12:00:00Z', now, 10)).toBe('Sin datos hace 48 h'.replace('48 h', '2 d'));
    expect(staleText('2026-12-01T12:00:00Z', now, 0)).toBeNull();
  });
});
