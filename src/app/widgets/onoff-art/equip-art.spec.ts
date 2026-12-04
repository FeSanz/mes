import { ONOFF_ICONS } from '../onoff-icons';
import { EQUIP_ART_KINDS, EquipArtComponent } from './equip-art.component';

describe('equip-art', () => {
  it('cada icono del On/Off tiene su equipo realista', () => {
    for (const i of ONOFF_ICONS) expect(EQUIP_ART_KINDS).toContain(i.value);
  });

  it('solo cambia la luz al encender; la pintura es la misma', () => {
    const c = new EquipArtComponent();
    c.body = '#1f5fa8';
    c.light = '#22c55e';
    const offTone = c.tone(.35);
    expect(c.led.glow).toBeNull();
    c.on = true;
    expect(c.led.glow).toBe('#22c55e');
    expect(c.tone(.35)).toBe(offTone);
    // torre: solo el tercer segmento se enciende
    expect(c.segs.map(s => s.glow !== null)).toEqual([false, false, true]);
  });

  it('ids de degradados únicos por instancia', () => {
    expect(new EquipArtComponent().id('lens')).not.toBe(new EquipArtComponent().id('lens'));
  });
});
