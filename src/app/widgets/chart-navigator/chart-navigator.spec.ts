import { clampRange, extent, isFull, seriesPaths } from './chart-navigator';

describe('chart-navigator', () => {
  const s = [{ color: '#f00', data: [{ x: 30, y: 5 }, { x: 10, y: 1 }, { x: 20, y: 9 }] }, { data: [{ x: 40, y: NaN }] }];

  it('extent ignora valores no numéricos', () => {
    expect(extent(s)).toEqual({ x0: 10, x1: 30, y0: 1, y1: 9 });
    expect(extent([])).toBeNull();
  });

  it('seriesPaths ordena por tiempo y escala de 0 a 100', () => {
    const [p] = seriesPaths(s, 40);
    expect(p.color).toBe('#f00');
    expect(p.line.startsWith('M0.000,')).toBeTrue();
    expect(p.line).toContain('100.000,');
    expect(p.area.endsWith('Z')).toBeTrue();
  });

  it('seriesPaths reduce series largas sin perder picos', () => {
    const data = Array.from({ length: 5000 }, (_, i) => ({ x: i, y: i === 2500 ? 1000 : 1 }));
    const [p] = seriesPaths([{ data }], 40, 100);
    expect(p.line.split('L').length).toBeLessThanOrEqual(200);
    expect(p.line).toContain(',2.00'); // el pico queda arriba
  });

  it('clampRange respeta límites y ancho mínimo', () => {
    expect(clampRange({ min: -5, max: 5 }, 0, 100, 1)).toEqual({ min: 0, max: 10 });
    expect(clampRange({ min: 95, max: 120 }, 0, 100, 1)).toEqual({ min: 75, max: 100 });
    expect(clampRange({ min: 50, max: 50 }, 0, 100, 10)).toEqual({ min: 50, max: 60 });
  });

  it('isFull', () => {
    expect(isFull(null, 0, 100)).toBeTrue();
    expect(isFull({ min: 0, max: 100 }, 0, 100)).toBeTrue();
    expect(isFull({ min: 10, max: 100 }, 0, 100)).toBeFalse();
  });
});
