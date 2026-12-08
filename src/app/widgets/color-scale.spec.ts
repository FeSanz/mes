import { guessScalePreset, normStops, stopColor, stopSegments, stopsFromPreset, SCALE_PRESETS } from './color-scale';
import { colorFor, readIndicator, zoneSegments } from './indicator/indicator-logic';

describe('color-scale', () => {
  const stops = [{ value: 0, color: '#0000ff' }, { value: 20, color: '#00ff00' }, { value: 40, color: '#ff0000' }];

  it('tramos: color del tramo donde cae el valor', () => {
    expect(stopColor(stops, -5)).toBe('#0000ff');
    expect(stopColor(stops, 19.9)).toBe('#0000ff');
    expect(stopColor(stops, 20)).toBe('#00ff00');
    expect(stopColor(stops, 99)).toBe('#ff0000');
  });

  it('suave: mezcla entre tramos vecinos', () => {
    expect(stopColor(stops, 10, 'smooth')).toBe('#008080');
    expect(stopColor(stops, 40, 'smooth')).toBe('#ff0000');
  });

  it('normaliza: descarta inválidos y ordena', () => {
    expect(normStops([{ value: 30, color: '#ff0000' }, { value: 'x', color: '#00ff00' }, { value: 5, color: 'rojo' }, { value: 1, color: '#0000ff' }]))
      .toEqual([{ value: 1, color: '#0000ff' }, { value: 30, color: '#ff0000' }]);
  });

  it('plantillas reparten los tramos entre mín y máx', () => {
    const t = stopsFromPreset('temperatura', 0, 100);
    expect(t.length).toBe(SCALE_PRESETS['temperatura'].colors.length);
    expect(t.map(s => s.value)).toEqual([0, 20, 35, 55, 70, 85]);
    expect(stopsFromPreset('semaforo', -10, 10)[0].value).toBe(-10);
  });

  it('segmentos cubren 0–1', () => {
    const segs = stopSegments(stops, 0, 80);
    expect(segs[0].from).toBe(0);
    expect(segs[segs.length - 1].to).toBe(1);
    expect(segs[1]).toEqual({ from: 0.25, to: 0.5, color: '#00ff00' });
  });

  it('indicador en modo escala', () => {
    const cfg = readIndicator({ widgetType: 'thermo', colorMode: 'scale', colorStops: stops, sensors: [{ min: 0, max: 80 }] });
    expect(cfg.colorMode).toBe('scale');
    expect(colorFor(25, cfg)).toBe('#00ff00');
    expect(zoneSegments(cfg).length).toBe(3);
    // sin tramos: la escala que corresponde al dato
    const empty = readIndicator({ colorMode: 'scale', colorStops: [] });
    expect(empty.colorMode).toBe('scale');
    expect(empty.stops.length).toBe(SCALE_PRESETS['temperatura'].colors.length);
  });

  it('escala por defecto según el dato', () => {
    expect(guessScalePreset('Temperatura horno', '°C')).toBe('temperatura');
    expect(guessScalePreset('Nivel tanque', '%')).toBe('frio');
    expect(guessScalePreset('Presión línea', 'bar')).toBe('violeta');
    expect(guessScalePreset('Potencia', 'kW')).toBe('calor');
    expect(guessScalePreset('Velocidad', 'ppm')).toBe('verde');
    expect(guessScalePreset('Sensor 3', '')).toBe('temperatura');
  });
});
