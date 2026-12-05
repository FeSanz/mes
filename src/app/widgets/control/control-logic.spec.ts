import { canOperate, confirms, isOn, nextSwitchValue, percent, readControl, snap, valueAllowed } from './control-logic';

describe('control-logic', () => {
  it('lee la configuración con valores por defecto', () => {
    const sw = readControl({ widgetType: 'switch' });
    expect(sw.onValue).toBe(1);
    expect(sw.offValue).toBe(0);
    expect(sw.confirm).toBeTrue();
    const sl = readControl({ widgetType: 'slider', min: '80', max: '20', step: '0.5' });
    expect(sl.min).toBe(20);
    expect(sl.max).toBe(80);
    expect(sl.confirm).toBeFalse();
    expect(readControl({ widgetType: 'otro' }).type).toBe('switch');
  });

  it('permisos: operadores solo si el widget lo permite', () => {
    const cfg = readControl({ widgetType: 'button' });
    expect(canOperate('Admin', cfg)).toBeTrue();
    expect(canOperate('Viewer', cfg)).toBeFalse();
    expect(canOperate('Andon', { ...cfg, operators: true })).toBeTrue();
    expect(canOperate('AccessManager', { ...cfg, operators: true })).toBeFalse();
    // rol nuevo: manda el nivel de Control
    expect(canOperate('Viewer', cfg, 'edit')).toBeTrue();
    expect(canOperate('Admin', cfg, 'view')).toBeFalse();
    expect(canOperate('Admin', { ...cfg, operators: true }, 'view')).toBeTrue();
    expect(canOperate('Admin', { ...cfg, operators: true }, 'none')).toBeFalse();
  });

  it('deslizador: ajusta al paso y al rango', () => {
    const cfg = readControl({ widgetType: 'slider', min: 0, max: 10, step: 0.5 });
    expect(snap(2.3, cfg)).toBe(2.5);
    expect(snap(12, cfg)).toBe(10);
    expect(snap(-3, cfg)).toBe(0);
    expect(valueAllowed(2.5, cfg)).toBeTrue();
    expect(valueAllowed(2.3, cfg)).toBeFalse();
    expect(percent(5, cfg)).toBe(50);
  });

  it('interruptor: estado y siguiente valor', () => {
    const cfg = readControl({ widgetType: 'switch', onValue: 100, offValue: 0 });
    expect(isOn(null, cfg)).toBeNull();
    expect(isOn(100, cfg)).toBeTrue();
    expect(isOn(0, cfg)).toBeFalse();
    expect(isOn(70, cfg)).toBeTrue();
    expect(nextSwitchValue(100, cfg)).toBe(0);
    expect(nextSwitchValue(null, cfg)).toBe(100);
    expect(valueAllowed(50, cfg)).toBeFalse();
    expect(confirms(100, 100)).toBeTrue();
    expect(confirms(99, 100)).toBeFalse();
  });
});
