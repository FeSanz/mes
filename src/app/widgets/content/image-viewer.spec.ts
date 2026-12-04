import { MAX_ZOOM, zoomAt } from './image-viewer.component';

describe('image-viewer zoomAt', () => {
  it('el punto bajo el cursor no se mueve al acercar', () => {
    const v = { s: 1, tx: 0, ty: 0 };
    const z = zoomAt(v, 2, 100, -50);
    // punto de imagen bajo el cursor antes: (100 - tx) / s ; después debe ser el mismo
    expect((100 - z.tx) / z.s).toBeCloseTo((100 - v.tx) / v.s);
    expect((-50 - z.ty) / z.s).toBeCloseTo((-50 - v.ty) / v.s);
  });
  it('limita el zoom y al volver a 1 recentra', () => {
    expect(zoomAt({ s: 4, tx: 10, ty: 10 }, 99, 0, 0).s).toBe(MAX_ZOOM);
    expect(zoomAt({ s: 2, tx: 30, ty: -20 }, 0.5, 5, 5)).toEqual({ s: 1, tx: 0, ty: 0 });
  });
});
