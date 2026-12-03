import { mixHex, pilotColors } from './pilot-light';

describe('pilot-light', () => {
  it('mixHex mezcla y acepta formato corto', () => {
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mixHex('#fff', '#000', 0)).toBe('#ffffff');
    expect(mixHex('#ff0000', '#000000', 1)).toBe('#000000');
    expect(mixHex('rojo', '#000000', 0)).toBe('#9aa0a6');
  });

  it('encendido: centro claro, borde oscuro y resplandor', () => {
    const c = pilotColors('#22c55e', true);
    expect(c.mid).toBe('#22c55e');
    expect(c.glow).toBe('#22c55e');
    expect(c.core).not.toBe(c.mid);
    expect(c.highlight).toBeGreaterThan(0.4);
  });

  it('apagado: lente oscura del mismo tono, sin resplandor', () => {
    const c = pilotColors('#22c55e', false);
    expect(c.glow).toBeNull();
    expect(c.mid).toBe(mixHex('#22c55e', '#000000', 0.72));
    expect(pilotColors('xyz', false).mid).toBe(mixHex('#22c55e', '#000000', 0.72));
  });
});
