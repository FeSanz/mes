import { DASHBOARD_THEMES, matchTheme, pickStyle } from './dashboard-themes';
import { sanitizeStyle } from './widget-style';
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
});
