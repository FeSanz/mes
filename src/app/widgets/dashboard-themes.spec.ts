import { DASHBOARD_THEMES, SHAPE_PRESETS, applyShape, currentTint, hexToHsl, hsl, matchShape, matchTheme, pickStyle, shapeOnly, themePreview, themeSettings, tintTheme } from './dashboard-themes';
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
    expect(matchTheme({ bg: '#123456', radius: 3 }, {})).toBeNull();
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
    expect(bg.endsWith(String(aurora.dark['pageBg']))).toBeTrue();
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

  it('themeSettings: tablero nuevo con la plantilla (Clásico sin nada, Tema sin colores, densidad propia)', () => {
    const get = (id: string) => DASHBOARD_THEMES.find(t => t.id === id)!;
    expect(themeSettings(get('original'))).toEqual({ appearance: {}, style: {}, styleDark: {} });
    const app = themeSettings(get('app'));
    expect(app.appearance).toEqual({ theme: 'auto', headerStyle: 'none' });
    expect(Object.keys(app.style).some(k => /color|bg/i.test(k))).toBeFalse();
    const indigo = themeSettings(get('indigo'));
    expect(indigo.appearance).toEqual({ theme: 'auto', headerStyle: 'color' });
    expect(indigo.style['bg']).toBe('#05022e');
    expect(matchTheme(indigo.style, indigo.styleDark)).toBe('indigo');
    indigo.style['bg'] = '#000';
    expect(get('indigo').light['bg']).toBe('#05022e');   // copia, no referencia
    expect(themeSettings(get('control')).view).toEqual({ density: 'compact' });
    expect(themeSettings(get('cartel')).appearance['titleAlign']).toBe('center');
  });

  it('cada plantilla se reconoce por su presentación, también con otro color', () => {
    const sigs = new Set<string>();
    for (const t of DASHBOARD_THEMES) {
      expect(matchTheme(t.light, t.dark)).withContext(t.id).toBe(t.id);
      sigs.add(t.id);
      for (const tint of t.tints || []) {
        const st = tintTheme(t, tint);
        expect(sanitizeStyle(st.light, 'dashboard').errors).withContext(t.id + ' ' + tint.label).toEqual([]);
        expect(sanitizeStyle(st.dark, 'dashboard').errors).withContext(t.id + ' ' + tint.label).toEqual([]);
        expect(matchTheme(st.light, st.dark)).withContext(t.id + ' ' + tint.label).toBe(t.id);
      }
    }
    expect(sigs.size).toBe(DASHBOARD_THEMES.length);
  });

  it('el primer color de una plantilla la deja tal cual; los demás la cambian', () => {
    const solido = DASHBOARD_THEMES.find(t => t.id === 'indigo')!;
    expect(tintTheme(solido, solido.tints![0]).light).toEqual(solido.light);
    const rojo = tintTheme(solido, { label: 'Rojo', color: '#dc2626' });
    expect(rojo.light['bg']).not.toBe('#05022e');
    expect(rojo.light['textColor']).toBe('#ffffff');
    expect(hexToHsl(String(rojo.light['bg']))[2]).toBeLessThanOrEqual(31);   // oscuro: el texto blanco se lee
    expect(currentTint(solido.light)).toBe('#05022e');
    expect(hsl(0, 100, 50)).toBe('#ff0000');
    expect(hexToHsl('#00ff00')).toEqual([120, 100, 50]);
  });
});
