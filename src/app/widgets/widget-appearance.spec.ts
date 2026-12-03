import { DEFAULT_ORG_SETTINGS, resolveAppearance, withOrgDefaults } from './widget-appearance';

describe('widget-appearance', () => {
  it('sin ajustes usa los valores por defecto (igual que hoy: encabezado con color, 12 px, título a la izquierda)', () => {
    expect(withOrgDefaults(null)).toEqual(DEFAULT_ORG_SETTINGS);
    expect(resolveAppearance({}, null)).toEqual({ theme: 'light', widgetBg: '', cardRadius: 12, headerStyle: 'color', titleAlign: 'left' });
  });

  it('el widget hereda de la organización si no define sus claves', () => {
    const org = { theme: 'dark' as const, headerStyle: 'none' as const, titleAlign: 'center' as const, cardRadius: 0, widgetBg: '#111111' };
    expect(resolveAppearance({ widgetType: 'gauge' }, org)).toEqual({ theme: 'dark', widgetBg: '#111111', cardRadius: 0, headerStyle: 'none', titleAlign: 'center' });
  });

  it('las claves del widget ganan a la organización; "inherit" o vacío hereda', () => {
    const org = { headerStyle: 'none' as const, cardRadius: 0 };
    expect(resolveAppearance({ headerStyle: 'color', titleAlign: 'center', cardRadius: 20 }, org))
      .toEqual(jasmine.objectContaining({ headerStyle: 'color', titleAlign: 'center', cardRadius: 20 }));
    expect(resolveAppearance({ headerStyle: 'inherit', cardRadius: '' }, org))
      .toEqual(jasmine.objectContaining({ headerStyle: 'none', cardRadius: 0 }));
  });

  it('valores inválidos se ignoran y el redondeo se acota a 0–32', () => {
    expect(withOrgDefaults({ theme: 'neon' as any, cardRadius: 99, titleAlign: 'right' as any })).toEqual(
      jasmine.objectContaining({ theme: 'light', cardRadius: 32, titleAlign: 'left' }));
    expect(resolveAppearance({ cardRadius: -5 }, null).cardRadius).toBe(0);
  });
});
