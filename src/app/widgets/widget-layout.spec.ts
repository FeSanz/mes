import { clampLayout, defaultHeight, nextFreeLayout, readLayout, resolveLayouts, sameLayout, widthFromColSize } from './widget-layout';

const w = (id: number, index: number, colSize: number, type = 'chart', layout?: any) =>
  ({ id, index, colSize, jsonParams: { widgetType: type, ...(layout ? { layout } : {}) } });

describe('widget-layout', () => {
  it('readLayout acepta solo layouts completos y los acota a 12 columnas', () => {
    expect(readLayout({})).toBeNull();
    expect(readLayout({ layout: { x: 1, y: 2, w: 3 } })).toBeNull();
    expect(readLayout({ layout: { x: 10, y: 0, w: 6, h: 4 } })).toEqual({ x: 6, y: 0, w: 6, h: 4 });
    expect(clampLayout({ x: -3, y: -1, w: 20, h: 0 })).toEqual({ x: 0, y: 0, w: 12, h: 1 });
  });

  it('widthFromColSize redondea los medios pasos anteriores y usa 4 si no hay dato', () => {
    expect(widthFromColSize(4.5)).toBe(5);
    expect(widthFromColSize(undefined)).toBe(4);
    expect(widthFromColSize(1)).toBe(2); // mínimo
  });

  it('sin layouts guardados acomoda en flujo según index y col_size (como la fila anterior)', () => {
    const { layouts, migrated } = resolveLayouts([w(1, 1, 6), w(2, 0, 6), w(3, 2, 4, 'metric')]);
    expect(migrated).toBe(3);
    expect(layouts.get(2)).toEqual({ x: 0, y: 0, w: 6, h: 9 });
    expect(layouts.get(1)).toEqual({ x: 6, y: 0, w: 6, h: 9 });
    expect(layouts.get(3)).toEqual({ x: 0, y: 9, w: 4, h: defaultHeight('metric') });
  });

  it('respeta los guardados y coloca debajo los que no tienen', () => {
    const { layouts, migrated } = resolveLayouts([w(1, 0, 6, 'chart', { x: 2, y: 0, w: 8, h: 5 }), w(2, 1, 4)]);
    expect(migrated).toBe(1);
    expect(layouts.get(1)).toEqual({ x: 2, y: 0, w: 8, h: 5 });
    expect(layouts.get(2)).toEqual({ x: 0, y: 5, w: 4, h: 9 });
  });

  it('nextFreeLayout va debajo de todo; sameLayout compara', () => {
    expect(nextFreeLayout([{ x: 0, y: 0, w: 6, h: 9 }, { x: 6, y: 3, w: 6, h: 9 }], 'metric')).toEqual({ x: 0, y: 12, w: 4, h: 5 });
    expect(sameLayout({ x: 1, y: 2, w: 3, h: 4 }, { x: 1, y: 2, w: 3, h: 4 })).toBeTrue();
    expect(sameLayout(null, { x: 1, y: 2, w: 3, h: 4 })).toBeFalse();
  });
});
