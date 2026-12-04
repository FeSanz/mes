import { APP_THEMES, contrastText, hexRgb, mix, themeVars } from './theme.service';
import { isLocalDev } from '../models/env';

describe('tema general (theme.service)', () => {
  it('colores: rgb, mezcla y texto con contraste', () => {
    expect(hexRgb('#0284c7')).toEqual([2, 132, 199]);
    expect(mix('#000000', '#ffffff', .5)).toBe('#808080');
    expect(contrastText('#0284c7')).toBe('#ffffff');
    expect(contrastText('#94a3b8')).toBe('#0b1220');
    // claros con texto blanco, oscuros con texto oscuro
    for (const t of APP_THEMES.slice(1)) {
      expect(contrastText(t.light!.primary)).withContext(t.id).toBe('#ffffff');
      expect(contrastText(t.dark!.primary)).withContext(t.id).toBe('#0b1220');
    }
  });

  it('Clásico no pone variables; las demás plantillas traen claro y oscuro', () => {
    expect(themeVars(APP_THEMES[0].light)).toEqual({});
    for (const t of APP_THEMES.slice(1)) {
      expect(t.light && t.dark).toBeTruthy();
      const v = themeVars(t.dark);
      expect(v['--ion-color-primary']).toBe(t.dark!.primary);
      expect(v['--ion-color-primary-rgb']).toBe(hexRgb(t.dark!.primary).join(', '));
      expect(v['--menu-accent']).toBe(t.dark!.primary);
    }
  });

  it('servidor remoto: solo se elige en local y nunca en el celular', () => {
    expect(isLocalDev('localhost', false)).toBeTrue();
    expect(isLocalDev('127.0.0.1', false)).toBeTrue();
    expect(isLocalDev('mes.onrender.com', false)).toBeFalse();
    expect(isLocalDev('localhost', true)).toBeFalse();
  });
});
