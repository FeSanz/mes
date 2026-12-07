import { contrastRatio, mergeStyles, pageBackground, parseCssText, sanitizeStyle, styleToCss, styleToCssText, styleWarnings } from './widget-style';

describe('widget-style', () => {
  it('sanitizeStyle acepta valores válidos y reporta el resto', () => {
    const r = sanitizeStyle({ bg: '#0a0f3c', textColor: 'rgba(255,255,255,.9)', radius: 40, font: 'comic', evil: 1, pageBg: '#000' });
    expect(r.style).toEqual({ bg: '#0a0f3c', textColor: 'rgba(255,255,255,.9)' });
    expect(r.errors.length).toBe(4);
  });

  it('no deja pasar CSS en un color', () => {
    expect(sanitizeStyle({ textColor: 'red;}body{display:none' }).style).toEqual({});
    expect(sanitizeStyle({ bg: 'rgb(300,0,0)' }).style).toEqual({});
  });

  it('pageBg solo a nivel tablero', () => {
    expect(sanitizeStyle({ pageBg: '#111' }, 'dashboard').style).toEqual({ pageBg: '#111' });
    expect(pageBackground({ pageBg: '#111', pageBg2: '#222', pageAngle: 90 })).toBe('linear-gradient(90deg, #111, #222)');
    expect(pageBackground({})).toBeNull();
  });

  it('parseCssText convierte declaraciones permitidas', () => {
    const r = parseCssText('background: linear-gradient(120deg, #001, #003); color: #fff; border: 2px solid #f00; border-radius: 4px; box-shadow: soft; font-family: monospace; width: 10px');
    expect(r.style).toEqual({ bgAngle: 120, bg: '#001', bg2: '#003', textColor: '#fff', borderWidth: 2, borderColor: '#f00', radius: 4, shadow: 'soft', font: 'mono' });
    expect(r.errors).toEqual(['width: propiedad no permitida']);
  });

  it('parseCssText rechaza selectores, llaves y url()', () => {
    expect(parseCssText('.x { color: red }').style).toEqual({});
    expect(parseCssText('background: url(http://x)').errors.length).toBe(1);
  });

  it('styleToCssText ida y vuelta', () => {
    const style = { bg: '#001', bg2: '#003', bgAngle: 120, textColor: '#fff', radius: 4 };
    expect(parseCssText(styleToCssText(style)).style).toEqual(style);
  });

  it('el widget gana sobre el tablero', () => {
    expect(mergeStyles({ bg: '#000', textColor: '#fff' }, { bg: '#111' })).toEqual({ bg: '#111', textColor: '#fff' });
  });

  it('mergeStyles elige texto legible si el widget cambia el fondo', () => {
    // widget blanco en un tablero de texto blanco → texto oscuro
    expect(mergeStyles({ bg: '#000', textColor: '#fff' }, { bg: '#ffffff' })['textColor']).toBe('#1f2328');
    // sin texto definido: según el fondo
    expect(mergeStyles({}, { bg: '#05022e' })['textColor']).toBe('#f3f4f6');
    // el texto que elige el widget se respeta
    expect(mergeStyles({}, { bg: '#fff', textColor: '#eee' })['textColor']).toBe('#eee');
    // fondo translúcido: no se adivina
    expect(mergeStyles({}, { bg: '#ffffff40' })['textColor']).toBeUndefined();
    // Tarjeta invisible: el texto se revisa contra el fondo del tablero
    const ghost = mergeStyles({ bg: 'transparent', pageBg: '#eef0f6', textColor: '#ffffff', headerText: '#ffffff', headerBg: '#05022e' }, {});
    expect(ghost['textColor']).toBe('#1f2328');
    expect(ghost['headerText']).toBe('#1f2328');
    expect(mergeStyles({ bg: 'transparent', pageBg: '#14161a', textColor: '#ffffff' }, {})['textColor']).toBe('#ffffff');
    expect(mergeStyles({ bg: 'transparent', textColor: '#ffffff' }, {})['textColor']).toBeUndefined();
  });

  it('styleToCss genera clases y variables solo de lo definido', () => {
    const r = styleToCss({ bg: '#000', borderWidth: 2 });
    expect(r.classes).toEqual(['ws-bg', 'ws-border']);
    expect(r.vars['--ws-border']).toBe('2px solid currentColor');
  });

  it('avisa poco contraste', () => {
    expect(contrastRatio('#000', '#fff')).toBeCloseTo(21, 0);
    expect(styleWarnings({ textColor: '#777', bg: '#888' }).length).toBe(1);
  });
});
