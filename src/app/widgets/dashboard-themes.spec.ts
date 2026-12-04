import { DASHBOARD_THEMES, SHAPE_PRESETS, applyShape, matchShape, matchTheme, pickStyle, shapeOnly, themePreview, themeSettings } from './dashboard-themes';
import { pageBackground, sanitizeStyle } from './widget-style';
import { resolveTheme, withOrgDefaults } from './widget-appearance';

describe('dashboard-themes', () => {
  it('cada tema es válido para el validador de estilo', () => {
    for (const t of DASHBOARD_THEMES) {
      expect(sanitizeStyle(t.light, 'dashboard').errors).toEqual([]);
      expect(sanitizeStyle(t.dark, 'dashboard').errors).toEqual([]);
    }
  });

  it('pickStyle usa el oscuro solo si la app está en oscuro y existe', () => {
    expect(pickStyle({ bg: '#fff' }, { bg: '#000' }, true)).toEqual({ bg: '#000' });
    expect(pickStyle({ bg: '#fff' }, { bg: '#000' }, false)).toEqual({ bg: '#fff' });
    expect(pickStyle({ bg: '#fff' }, {}, true)).toEqual({ bg: '#fff' });
  });

  it('matchTheme reconoce un tema aunque cambie el orden o el tipo de los valores', () => {
    const limpio = DASHBOARD_THEMES.find(t => t.id === 'limpio')!;
    const light: Record<string, string> = {};
    Object.keys(limpio.light).reverse().forEach(k => (light[k] = String(limpio.light[k])));
    expect(matchTheme(light, limpio.dark)).toBe('limpio');
    expect(matchTheme({}, {})).toBe('original');
    expect(matchTheme({ bg: '#123456' }, {})).toBeNull();
  });

  it('tema automático sigue a la app', () => {
    expect(withOrgDefaults({ theme: 'auto' }).theme).toBe('auto');
    expect(resolveTheme({ theme: 'auto' }, true).theme).toBe('dark');
    expect(resolveTheme({ theme: 'auto' }, false).theme).toBe('light');
    expect(resolveTheme({ theme: 'dark' }, false).theme).toBe('dark');
  });

  it('las miniaturas de los temas son distintas entre sí', () => {
    const sig = (dark: boolean) => DASHBOARD_THEMES.map(t => JSON.stringify(themePreview(t, dark)));
    expect(new Set(sig(false)).size).toBe(DASHBOARD_THEMES.length);
    expect(new Set(sig(true)).size).toBe(DASHBOARD_THEMES.length);
  });

  it('las plantillas con manchas generan degradados radiales sobre el fondo', () => {
    const aurora = DASHBOARD_THEMES.find(t => t.id === 'aurora')!;
    const bg = pageBackground(aurora.dark)!;
    expect(bg.split('radial-gradient').length - 1).toBe(6);
    expect(bg.endsWith('#0b1020')).toBeTrue();
    expect(pageBackground({ pageBg: '#fff', pagePattern: 'none' })).toBe('#fff');
  });
  it('las formas son válidas y conservan los colores', () => {
    const base = { bg: '#05022e', textColor: '#ffffff', borderColor: '#ff0000' };
    for (const sh of SHAPE_PRESETS) {
      const out = applyShape(base, sh);
      expect(sanitizeStyle(out, 'dashboard').errors).withContext(sh.id).toEqual([]);
      expect(out['textColor']).withContext(sh.id).toBe('#ffffff');
      expect(matchShape(out, sh.headerStyle)).withContext(sh.id).toBe(sh.id);
    }
    const contorno = SHAPE_PRESETS.find(s => s.id === 'contorno')!;
    expect(applyShape(base, contorno)['borderColor']).toBe('#ff0000');
    expect(applyShape({}, contorno)['borderColor']).toBeTruthy();
  });

  it('salir de "Sin recuadro" devuelve el fondo de tarjeta', () => {
    const sin = applyShape({ bg: '#fff' }, SHAPE_PRESETS.find(s => s.id === 'sin-recuadro')!);
    expect(sin['bg']).toBe('transparent');
    expect(applyShape(sin, SHAPE_PRESETS[0])['bg']).toBeUndefined();
  });

  it('shapeOnly deja solo la forma; Índigo es el tablero 7', () => {
    expect(shapeOnly({ bg: '#000', radius: 6, shadow: 'none', textColor: '#fff' })).toEqual({ radius: 6, shadow: 'none' });
    const indigo = DASHBOARD_THEMES.find(t => t.id === 'indigo')!;
    expect(indigo.dark).toEqual(jasmine.objectContaining({ bg: '#05022e', pageBg: '#14161a', headerBg: '#05022e', radius: 6 }));
    expect(indigo.appearance?.headerStyle).toBe('color');
  });

  it('themeSettings: tablero nuevo con el tema (igual que aplicarlo; Original sin nada, De la app sin colores)', () => {
    const get = (id: string) => DASHBOARD_THEMES.find(t => t.id === id)!;
    expect(themeSettings(get('original'))).toEqual({ appearance: {}, style: {}, styleDark: {} });
    expect(themeSettings(get('app'))).toEqual({ appearance: { theme: 'auto', headerStyle: 'none' }, style: {}, styleDark: {} });
    const indigo = themeSettings(get('indigo'));
    expect(indigo.appearance).toEqual({ theme: 'auto', headerStyle: 'color' });
    expect(indigo.style['bg']).toBe('#05022e');
    expect(matchTheme(indigo.style, indigo.styleDark)).toBe('indigo');
    indigo.style['bg'] = '#000';
    expect(get('indigo').light['bg']).toBe('#05022e');   // copia, no referencia
  });
});
