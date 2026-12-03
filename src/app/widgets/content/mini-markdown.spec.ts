import { miniMarkdown } from './mini-markdown';

describe('miniMarkdown', () => {
  it('escapa HTML (sin scripts ni atributos)', () => {
    const html = miniMarkdown('<img src=x onerror=alert(1)> <script>x</script>');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<script');
    expect(html).toContain('&lt;img');
  });
  it('títulos, negrita, cursiva y código', () => {
    expect(miniMarkdown('# Hola')).toBe('<h3>Hola</h3>');
    expect(miniMarkdown('**a** y *b* `c`')).toBe('<p><strong>a</strong> y <em>b</em> <code>c</code></p>');
  });
  it('listas y párrafos', () => {
    expect(miniMarkdown('- uno\n- dos\n\ntexto\nlinea')).toBe('<ul><li>uno</li><li>dos</li></ul><p>texto<br>linea</p>');
    expect(miniMarkdown('1. a\n2. b')).toBe('<ol><li>a</li><li>b</li></ol>');
  });
  it('vacío', () => {
    expect(miniMarkdown(null)).toBe('');
  });
});
