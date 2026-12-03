import { compactAppearance, densityMargin, mergeAppearance, sanitizeView } from './dashboard-settings';
import { GRID_MARGIN } from './widget-layout';

describe('dashboard-settings', () => {
  it('sanitizeView acepta solo valores de la lista', () => {
    expect(sanitizeView({ density: 'compact', refreshSec: '60', otro: 1 })).toEqual({ density: 'compact', refreshSec: 60 });
    expect(sanitizeView({ density: 'mini', refreshSec: 7 })).toEqual({});
    expect(sanitizeView(null)).toEqual({});
    expect(sanitizeView({ fit: 'fixed' })).toEqual({ fit: 'fixed' });
    expect(sanitizeView({ fit: 'zoom' })).toEqual({});
  });

  it('el tablero sobrescribe solo lo que define', () => {
    const org = { theme: 'light' as const, cardRadius: 12, widgetBg: '#fff' };
    expect(mergeAppearance(org, { theme: 'dark', widgetBg: '' })).toEqual({ theme: 'dark', cardRadius: 12, widgetBg: '#fff' });
    expect(mergeAppearance(null, null)).toEqual({});
  });

  it('compactAppearance quita lo heredado', () => {
    expect(compactAppearance({ theme: 'dark', dashboardBg: '', cardRadius: 0, headerStyle: undefined })).toEqual({ theme: 'dark', cardRadius: 0 });
  });

  it('margen por densidad', () => {
    expect(densityMargin(undefined)).toBe(GRID_MARGIN);
    expect(densityMargin('compact')).toBeLessThan(GRID_MARGIN);
    expect(densityMargin('comfortable')).toBeGreaterThan(GRID_MARGIN);
  });
});
