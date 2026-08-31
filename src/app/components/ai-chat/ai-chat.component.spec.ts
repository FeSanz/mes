import { aApex, aHtml, seVe, siguienteFoco } from './ai-chat.component';

/**
 * El renderizador de markdown de la burbuja. Es lo unico del componente con
 * logica de verdad -- un parser -- y lo unico que, si se rompe, se rompe en
 * silencio: la respuesta seguiria apareciendo, solo que con los pipes crudos
 * otra vez, o peor, con HTML del modelo sin escapar.
 *
 *   cd mes && npx ng test --include=src/app/components/ai-chat/ai-chat.component.spec.ts
 */
describe('aHtml (markdown de la burbuja)', () => {

  it('convierte una tabla markdown en <table>', () => {
    const html = aHtml('| Estado | Cantidad |\n|--------|----------|\n| RELEASED | 86 |');
    expect(html).toContain('<table class="ai-md-tabla">');
    expect(html).toContain('<th>Estado</th>');
    expect(html).toContain('<td>RELEASED</td>');
    expect(html).toContain('<td>86</td>');
    // Lo que se veia en pantalla antes de esto.
    expect(html).not.toContain('|---');
  });

  // El modelo escribe la separadora con en-dash y em-dash a cada rato. Sin esto
  // la tabla no se detecta y sale como texto crudo, que es justo el sintoma.
  it('detecta la separadora con guion normal, en-dash y em-dash', () => {
    for (const guion of ['-', '–', '—']) {
      const sep = `|${guion.repeat(6)}|${guion.repeat(6)}|`;
      const html = aHtml(`| A | B |\n${sep}\n| 1 | 2 |`);
      expect(html).withContext(`separadora con "${guion}"`).toContain('<table class="ai-md-tabla">');
    }
  });

  it('escapa el HTML que venga en el texto, tambien dentro de una celda', () => {
    const html = aHtml('| Maquina |\n|---|\n| <script>alert(1)</script> |');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('escapa el HTML en un parrafo suelto', () => {
    const html = aHtml('<img src=x onerror=alert(1)>');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });

  it('pinta listas, encabezados, negrita, cursiva y code', () => {
    expect(aHtml('- uno\n- dos')).toBe('<ul><li>uno</li><li>dos</li></ul>');
    expect(aHtml('## Titulo')).toContain('<div class="ai-md-titulo">Titulo</div>');
    expect(aHtml('**fuerte**')).toContain('<strong>fuerte</strong>');
    expect(aHtml('__fuerte__')).toContain('<strong>fuerte</strong>');
    expect(aHtml('*suave*')).toContain('<em>suave</em>');
    expect(aHtml('`codigo`')).toContain('<code>codigo</code>');
  });

  it('no revienta con texto vacio ni con null', () => {
    expect(aHtml('')).toBe('');
    expect(aHtml(null as any)).toBe('');
  });

  // ApexCharts pinta leyenda y titulo del tooltip con innerHTML sin escapar, y
  // el sanitizador de Angular no ve ese DOM: una maquina llamada <img onerror>
  // en la base era XSS almacenado. La tabla accesible va interpolada en la
  // plantilla (escapa sola), asi que ahi el nombre viaja crudo.
  it('escapa el HTML en lo que entra a ApexCharts, y solo ahi', () => {
    const cfg = aApex({
      titulo: 't', tipo: 'barras', unidad: '',
      eje_x: ['<b>x</b>'],
      series: [{ nombre: '<img src=x onerror=alert(1)>', datos: [1] }],
    } as any);
    expect(cfg.series[0].name).not.toContain('<img');
    expect(cfg.series[0].name).toContain('&lt;img');
    expect(cfg.xaxis.categories[0]).not.toContain('<b>');
    expect(cfg.tabla.encabezados[1]).toContain('<img');   // crudo: lo escapa la plantilla
  });

  it('una linea con | pero sin separadora es un parrafo, no una tabla', () => {
    const html = aHtml('El turno 1 | el turno 2 son distintos');
    expect(html).not.toContain('<table');
    expect(html).toContain('<p>');
  });
});

/**
 * La trampa de foco del modal de la grafica ampliada. El modal lleva
 * aria-modal="true", que al lector de pantalla le promete que lo de detras no
 * existe; si el Tab sale igual, esa promesa es mentira.
 */
describe('siguienteFoco (trampa de foco del modal)', () => {
  const lista = ['a', 'b', 'c'];

  it('en medio no estorba: deja pasar el Tab del navegador', () => {
    expect(siguienteFoco(lista, 'b', false)).toBeNull();
    expect(siguienteFoco(lista, 'b', true)).toBeNull();
  });

  it('del ultimo hacia delante vuelve al primero', () => {
    expect(siguienteFoco(lista, 'c', false)).toBe('a');
  });

  it('del primero hacia atras salta al ultimo', () => {
    expect(siguienteFoco(lista, 'a', true)).toBe('c');
  });

  it('del primero hacia delante y del ultimo hacia atras no estorba', () => {
    expect(siguienteFoco(lista, 'a', false)).toBeNull();
    expect(siguienteFoco(lista, 'c', true)).toBeNull();
  });

  // El caso que importa: el foco se escapo (clic en la pagina de detras, o el
  // navegador lo dejo en el <body>). Es cuando MAS falta hace traerlo.
  it('si el foco se escapo, lo trae de vuelta', () => {
    expect(siguienteFoco(lista, null, false)).toBe('a');
    expect(siguienteFoco(lista, null, true)).toBe('c');
    expect(siguienteFoco(lista, 'fuera', false)).toBe('a');
    expect(siguienteFoco(lista, 'fuera', true)).toBe('c');
  });

  it('con un solo elemento el foco se queda donde esta', () => {
    expect(siguienteFoco(['solo'], 'solo', false)).toBe('solo');
    expect(siguienteFoco(['solo'], 'solo', true)).toBe('solo');
  });

  it('sin nada enfocable no hace nada', () => {
    expect(siguienteFoco([], null, false)).toBeNull();
    expect(siguienteFoco([], 'x', true)).toBeNull();
  });
});

/**
 * `seVe` decide quien entra en el recorrido del Tab dentro del modal.
 *
 * Existe por un caso concreto: el menu CERRADO de ApexCharts no es
 * `display: none`, es `opacity: 0` con `pointer-events: none`. Sigue midiendo,
 * asi que la primera version --que preguntaba por `getClientRects()`-- lo daba
 * por visible y el Tab llevaba el foco a tres opciones que no se ven.
 *
 * Se prueba con elementos de mentira y NO con el DOM: que `opacity: 0` siga
 * teniendo caja es una garantia del navegador, no codigo nuestro, y ademas en el
 * contexto de Karma nada de lo que se cuelga del body llega a maquetarse. Lo que
 * si es nuestro --y lo que se prueba-- es la eleccion entre `checkVisibility` y
 * el respaldo para WebViews viejos.
 */
describe('seVe (que entra en el recorrido del Tab)', () => {

  it('usa checkVisibility cuando el navegador la trae', () => {
    const visible = { checkVisibility: () => true } as any;
    const oculto = { checkVisibility: () => false } as any;
    expect(seVe(visible)).toBe(true);
    expect(seVe(oculto)).toBe(false);
  });

  it('le pasa a checkVisibility las dos comprobaciones que hacen falta', () => {
    let opciones: any = null;
    seVe({ checkVisibility: (o: any) => { opciones = o; return true; } } as any);
    // Sin opacityProperty, el menu cerrado de ApexCharts (opacity:0) contaria
    // como visible, que es el fallo que esto vino a arreglar.
    expect(opciones).toEqual({ opacityProperty: true, visibilityProperty: true });
  });

  it('sin checkVisibility se cae a mirar si ocupa sitio', () => {
    const conCaja = { getClientRects: () => [{}] } as any;
    const sinCaja = { getClientRects: () => [] } as any;
    expect(seVe(conCaja)).toBe(true);
    expect(seVe(sinCaja)).toBe(false);
  });
});
