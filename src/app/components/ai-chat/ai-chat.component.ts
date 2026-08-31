import { CommonModule } from '@angular/common';
import { AfterViewChecked, Component, ElementRef, HostListener, OnDestroy, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonIcon, IonSpinner } from '@ionic/angular/standalone';
import { NgApexchartsModule } from 'ng-apexcharts';
import { addIcons } from 'ionicons';
import { closeOutline, sendOutline, documentTextOutline, expandOutline, ellipsisVertical, trashOutline } from 'ionicons/icons';
import { AiGrafica, AiMensaje, AiReporte, AiService } from 'src/app/services/ai.service';
import { AlertsService } from 'src/app/services/alerts.service';

/**
 * Del formato del backend al de ApexCharts. La traduccion vive aqui a proposito:
 * el backend manda datos, no configuracion de una libreria.
 *
 * Sin toolbar, sin animacion y sin puntos: es una grafica de 300 px dentro de un
 * chat, para mirarla, no para explorarla. Para explorarla esta el boton de
 * ampliar, que la vuelve a montar con toolbar y zoom -- ver `ampliar()`.
 *
 * `alMontar` avisa cuando ApexCharts termino de dibujar. Hace falta porque el
 * dibujo ocurre DESPUES del ciclo de deteccion de cambios en el que llego el
 * mensaje: sin ese aviso el chat baja antes de que la grafica ocupe su alto y
 * la respuesta se queda a media pantalla.
 *
 * El color NO se decide adivinando el tema. La primera version miraba si el
 * body tenia la clase 'dark' y salia una grafica oscura sobre un panel claro:
 * esa clase la pone la app segun `prefers-color-scheme: light`, que no es lo
 * mismo que el color que acaba teniendo el panel. Se lee el color de texto que
 * este puesto, y el fondo se deja transparente para que sea el del mensaje.
 */
/**
 * ApexCharts pinta la leyenda y el titulo del tooltip con innerHTML, SIN
 * escapar (Legend.js / Labels.js de la libreria). El sanitizador de Angular no
 * interviene: es DOM que crea la libreria, no un binding. Una maquina llamada
 * `<img onerror=...>` en la base seria XSS almacenado en cuanto alguien pidiera
 * "grafica la produccion por maquina". Todo texto que entra a ApexCharts pasa
 * por aqui; la tabla accesible NO -- va interpolada en la plantilla, que ya
 * escapa sola, y escaparla dos veces mostraria `&lt;`.
 */
function escaparParaApex(t: string | number): string {
  return String(t)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function aApex(g: AiGrafica, alMontar?: () => void) {
  return {
    // El titulo lo pinta la plantilla como <figcaption>, no ApexCharts: asi es
    // texto de la pagina -- se copia, se busca y lo lee un lector de pantalla --
    // en vez de un <text> dentro del SVG.
    titulo: g.titulo,
    // Los mismos numeros en una tabla, escondida a la vista pero no al lector de
    // pantalla. Una grafica en SVG para quien no la ve es un hueco: puede oir
    // "grafica" y nada mas. La alternativa NO es describirla con palabras, que
    // es dar una opinion; es dar los datos.
    tabla: {
      encabezados: ['', ...g.series.map((s) => s.nombre + (g.unidad ? ` (${g.unidad})` : ''))],
      filas: g.eje_x.map((x, i) => [etiqueta(x), ...g.series.map((s) => s.datos[i])]),
    },
    series: g.series.map((s) => ({ name: escaparParaApex(s.nombre), data: s.datos })),
    chart: {
      type: (g.tipo === 'barras' ? 'bar' : 'line') as any,
      height: 190,
      toolbar: { show: false },
      animations: { enabled: false },
      fontFamily: 'inherit',
      background: 'transparent',
      foreColor: getComputedStyle(document.body).getPropertyValue('--ion-text-color').trim() || '#666',
      events: alMontar ? { mounted: alMontar } : undefined,
    },
    xaxis: {
      categories: g.eje_x.map((x) => escaparParaApex(etiqueta(x))),
      // Con 30 tramos las etiquetas se pisan: se dejan 6 y se rotan.
      tickAmount: 6,
      labels: { rotate: -45, style: { fontSize: '10px' } },
    },
    yaxis: { title: { text: g.unidad || undefined }, labels: { style: { fontSize: '10px' } } },
    stroke: { curve: 'smooth' as const, width: g.tipo === 'barras' ? 0 : 2 },
    dataLabels: { enabled: false },
    legend: { fontSize: '11px', markers: { width: 8, height: 8 } },
  };
}

/** Las fechas ISO llegan enteras y no caben: se recortan a dia y hora. */
function etiqueta(x: string | number): string {
  const s = String(x);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  return m ? `${m[3]}/${m[2]} ${m[4]}:${m[5]}` : s;
}

/**
 * Markdown del modelo -> HTML, a mano. Cubre lo que el modelo usa de verdad:
 * tablas, encabezados, listas, negrita, cursiva y `code`.
 *
 * Antes se pintaba como texto plano y solo se quitaban los marcadores, pero las
 * tablas no se pueden "quitar": salian en pantalla los pipes y la fila de
 * guiones, que es como se veia hasta ahora. Un renderizador de 40 lineas cuesta
 * menos que una libreria y menos que enseñar `|---|---|` a un operador.
 *
 * INVARIANTE DE SEGURIDAD (XSS): TODO texto dinamico -- del usuario y del
 * modelo -- pasa por esc() ANTES de que se inserte ninguna etiqueta. Aqui no se
 * generan enlaces ni imagenes ni atributos, asi que no existe un href/src donde
 * inyectar `javascript:`. Si algun dia se agregan enlaces, HAY QUE sanear el
 * esquema (rechazar lo que no sea http/https) o se abre el agujero.
 *
 * Porteado del asistente de AICM, que ya lo tenia resuelto y probado.
 */
export function aHtml(texto: string): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const enLinea = (s: string) => esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/__(.+?)__/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
  const celdas = (fila: string) =>
    fila.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map((c) => c.trim());

  const lineas = (texto || '').split('\n');
  let html = '';
  let i = 0;
  while (i < lineas.length) {
    const linea = lineas[i];

    // Tabla: una fila con | seguida de la separadora (---|---). La separadora
    // acepta guion normal y tambien en-dash y em-dash, que el modelo usa a cada
    // rato y que antes rompian la deteccion -- la tabla salia como texto crudo.
    if (linea.includes('|') && i + 1 < lineas.length &&
        /^\s*\|?[\s:|–—-]*[–—-][\s:|–—-]*$/.test(lineas[i + 1])) {
      const encabezado = celdas(linea);
      i += 2;
      const cuerpo: string[][] = [];
      while (i < lineas.length && lineas[i].includes('|')) { cuerpo.push(celdas(lineas[i])); i++; }
      html += '<div class="ai-md-tabla-caja"><table class="ai-md-tabla"><thead><tr>'
        + encabezado.map((h) => `<th>${enLinea(h)}</th>`).join('')
        + '</tr></thead><tbody>'
        + cuerpo.map((f) => '<tr>' + f.map((c) => `<td>${enLinea(c)}</td>`).join('') + '</tr>').join('')
        + '</tbody></table></div>';
      continue;
    }

    // Encabezado (#, ##, ###...) -> linea de titulo. El panel mide 360 px: un
    // <h1> de verdad se comeria media pantalla.
    const enc = linea.match(/^\s*(#{1,6})\s+(.*)$/);
    if (enc) {
      html += `<div class="ai-md-titulo">${enLinea(enc[2])}</div>`;
      i++;
      continue;
    }

    if (/^\s*[-*]\s+/.test(linea)) {
      const puntos: string[] = [];
      while (i < lineas.length && /^\s*[-*]\s+/.test(lineas[i])) {
        puntos.push(lineas[i].replace(/^\s*[-*]\s+/, ''));
        i++;
      }
      html += '<ul>' + puntos.map((p) => `<li>${enLinea(p)}</li>`).join('') + '</ul>';
      continue;
    }

    if (linea.trim()) html += `<p>${enLinea(linea)}</p>`;
    i++;
  }
  return html;
}

/**
 * Los textos de la barra de ApexCharts, en espanol. Es la via que da la propia
 * libreria (`chart.locales` + `defaultLocale`), asi que el texto visible y el
 * `title` cambian juntos y no hay que parchear el DOM para esto.
 *
 * Con la configuracion de aqui --barra encendida, zoom encendido-- solo salen el
 * menu y sus tres descargas; el resto de claves van igual porque cuestan una
 * linea y evitan que la barra salga a medio traducir el dia que se encienda otra
 * herramienta.
 */
const LOCALE_BARRA = {
  exportToSVG: 'Descargar SVG',
  exportToPNG: 'Descargar PNG',
  exportToCSV: 'Descargar CSV',
  menu: 'Menu',
  selection: 'Seleccion',
  selectionZoom: 'Zoom de seleccion',
  zoomIn: 'Acercar',
  zoomOut: 'Alejar',
  pan: 'Desplazar',
  reset: 'Restablecer',
};

/**
 * ¿Se ve de verdad? Ocupar sitio no basta: el menu cerrado de ApexCharts es
 * `opacity: 0` con `pointer-events: none`, sigue midiendo y sus tres opciones se
 * colaban en el recorrido del Tab.
 *
 * `checkVisibility` mira opacidad, visibility y display de una vez. Donde no
 * exista --un WebView viejo de Android-- se cae a la comprobacion de siempre,
 * que se equivoca en este caso pero no rompe nada: como mucho el Tab pasa por
 * unas opciones invisibles, que es lo que pasaba antes.
 */
export function seVe(el: HTMLElement): boolean {
  const comprobar = (el as any).checkVisibility;
  return typeof comprobar === 'function'
    ? comprobar.call(el, { opacityProperty: true, visibilityProperty: true })
    : el.getClientRects().length > 0;
}

/**
 * A quien le toca el foco cuando se pulsa Tab dentro de un dialogo modal.
 *
 * Devuelve el elemento al que hay que mover el foco a mano, o null si el
 * navegador ya lo iba a dejar donde toca y no hay que estorbarle.
 *
 * Esta suelta y no dentro del componente para poder probarla: la parte con
 * enjundia es "¿en que borde estoy y hacia donde voy?", no la consulta al DOM.
 *
 * `activo` fuera de la lista significa que el foco se escapo -- por un clic en
 * la pagina de detras, o porque el navegador lo dejo en el <body>. Ese es el
 * caso en el que MAS falta hace traerlo de vuelta, asi que no se ignora.
 */
export function siguienteFoco<T>(enfocables: T[], activo: T | null, shift: boolean): T | null {
  if (!enfocables.length) return null;
  const primero = enfocables[0];
  const ultimo = enfocables[enfocables.length - 1];
  const i = activo === null ? -1 : enfocables.indexOf(activo);

  if (shift) return (i === -1 || i === 0) ? ultimo : null;
  return (i === -1 || i === enfocables.length - 1) ? primero : null;
}

/**
 * Burbuja del asistente IA. Tamaño fijo, sin arrastrar ni redimensionar.
 *
 * NO es un widget: no entra al ngSwitch de monitoring.page.html ni a
 * mes_dashboards. Se monta una sola vez en app.component.html y vive encima de
 * cualquier pagina.
 */
@Component({
  selector: 'app-ai-chat',
  templateUrl: './ai-chat.component.html',
  styleUrls: ['./ai-chat.component.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonIcon, IonSpinner, NgApexchartsModule],
})
export class AiChatComponent implements AfterViewChecked, OnDestroy {
  @ViewChild('cuerpo') cuerpo?: ElementRef<HTMLDivElement>;
  @ViewChild('entrada') entrada?: ElementRef<HTMLTextAreaElement>;
  @ViewChild('lanzador') lanzador?: ElementRef<HTMLButtonElement>;
  @ViewChild('cerrarModal') cerrarModal?: ElementRef<HTMLButtonElement>;
  @ViewChild('modalCaja') modalCaja?: ElementRef<HTMLElement>;

  abierto = false;
  enviando = false;
  texto = '';

  // El menu de los tres puntos de la cabecera.
  menu = false;
  // Se pone al eliminar, para que la burbuja se vaya sin esperar a recargar.
  // El estado de verdad es AI_FLAG en el servidor; esto solo lo refleja.
  oculto = false;

  // "Eliminar" apaga el asistente de la compañia ENTERA, no solo de esta
  // pantalla. El backend lo reserva a SuperAdmin y contesta 403 al resto, asi
  // que a los demas ni se les ofrece.
  readonly puedeEliminar = (() => {
    try {
      return JSON.parse(localStorage.getItem('userData') || '{}')?.Role === 'SuperAdmin';
    } catch {
      return false;
    }
  })();

  // Lo que se ofrece con el panel vacio. Cuatro y cortos: una lista larga es un
  // menu, y un menu obliga a leerlo antes de escribir. Cada uno cae en una sola
  // herramienta del backend (panorama, produccion, paros, ordenes), que es lo
  // que hace que respondan rapido y sin rodeos.
  readonly ATAJOS = [
    '¿Cómo va la planta hoy?',
    'Producción de esta semana',
    'Paros de los últimos 7 días',
    'Órdenes atrasadas',
  ];
  // Las graficas se guardan ya traducidas: mapearlas en la plantilla las
  // recalcularia en cada ciclo de deteccion de cambios y ApexCharts se
  // redibujaria sin parar. `html` va por lo mismo: el markdown se convierte una
  // vez, al llegar el mensaje, no en cada ciclo desde la plantilla.
  //
  // `content` guarda el markdown TAL CUAL lo mando el modelo, porque es lo que
  // viaja como historial en el turno siguiente. Lo que se pinta es `html`.
  mensajes: (AiMensaje & {
    html?: string;
    graficas?: any[];
    reporte?: AiReporte | null;
    bajando?: boolean;
  })[] = [];

  // La grafica que se esta viendo en grande, o null. Es una copia con toolbar y
  // zoom encendidos: en el panel de 360 px estorban, en el modal son el motivo.
  graficaAmpliada: any = null;

  // Si el usuario subio a releer algo, no se le arrastra al fondo cuando llega
  // la respuesta. Solo su propia pregunta lo baja siempre.
  private pegadoAbajo = true;
  // A quien hay que darle el foco en cuanto exista. No se puede enfocar en el
  // (click): el elemento que va a recibirlo todavia no esta en el DOM, porque lo
  // dibuja el *ngIf de este mismo cambio.
  private enfocar: 'entrada' | 'lanzador' | 'cerrarModal' | null = null;
  // Vigila cuando ApexCharts abre o cierra su menu. Se suelta al cerrar el
  // modal: un observador vivo sobre un DOM que ya no existe es una fuga.
  private vigilanteDelMenu: MutationObserver | null = null;
  // El boton de ampliar que abrio el modal, para devolverle el foco al cerrar.
  // Se guarda el elemento y no un indice: los mensajes crecen y el indice de
  // ayer apunta a otra grafica hoy.
  private abrioElModal: HTMLElement | null = null;

  constructor(private ai: AiService, private alerts: AlertsService) {
    addIcons({ closeOutline, sendOutline, documentTextOutline, expandOutline, ellipsisVertical, trashOutline });
  }

  ngAfterViewChecked() {
    // La barra de ApexCharts se dibuja cuando la libreria quiere, y su evento
    // `mounted` llega antes de que este componente tenga resuelto el @ViewChild
    // del modal (el ngAfterViewInit del hijo corre antes que el del padre). En
    // vez de perseguir el evento se mira aqui, que es el sitio donde ya se sabe
    // que la vista esta lista. `accesibilizarBarra()` se corta sola en cuanto ve
    // el trabajo hecho, asi que esto no cuesta nada.
    if (this.graficaAmpliada) this.accesibilizarBarra();

    if (this.enfocar) {
      const destino = this.enfocar === 'entrada' ? this.entrada
        : this.enfocar === 'cerrarModal' ? this.cerrarModal
          : this.lanzador;
      if (destino) {
        destino.nativeElement.focus();
        this.enfocar = null;
      }
    }
  }

  /**
   * Al abrir, el foco va al campo de texto: quien navega con teclado abre el
   * panel y ya puede escribir. Al cerrar, VUELVE al boton -- si no, el foco se
   * queda en un elemento que acaba de desaparecer y el navegador lo manda al
   * principio del documento, o sea a recorrer el MES entero para volver aqui.
   */
  alternar() {
    this.abierto = !this.abierto;
    this.menu = false;
    if (this.abierto) { this.pegadoAbajo = true; this.bajar(true); }
    this.enfocar = this.abierto ? 'entrada' : 'lanzador';
  }

  // Escape cierra, como cualquier panel. En el documento y no en el panel
  // porque el foco puede estar en el textarea, en un boton de la cabecera o en
  // ningun sitio si se abrio con el raton.
  //
  // Primero cierra la grafica ampliada: es lo de mas arriba en la pila, y si
  // Escape cerrara el panel entero se llevaria por delante la conversacion que
  // el usuario estaba mirando.
  @HostListener('document:keydown.escape')
  cerrarConEscape() {
    if (this.graficaAmpliada) { this.cerrarAmpliada(); return; }
    if (this.menu) { this.menu = false; return; }
    if (this.abierto) this.alternar();
  }

  /**
   * Abre la grafica en grande, ahi si con toolbar y zoom.
   *
   * `events` NO puede ir en undefined: ApexCharts lee `chart.events.beforeMount`
   * sin comprobar que exista, asi que dejarlo asi revienta el montaje y el modal
   * sale vacio. Aqui el `mounted` no sirve para desplazar --el modal no
   * desplaza nada-- sino para arreglarle la accesibilidad a la barra de
   * herramientas, que ApexCharts dibuja despues; ver `accesibilizarBarra()`.
   *
   * `locales` en espanol: la barra sale con "Download SVG" y el resto del panel
   * esta en espanol. Y no vale poner un aria-label traducido encima del texto
   * en ingles -- el nombre accesible tiene que contener lo que se ve, o quien
   * dicta por voz pide "descargar" y no pasa nada.
   *
   * El foco entra al modal, se queda dentro mientras esta abierto y vuelve al
   * boton que lo abrio. Sin eso, quien navega con teclado abre la grafica y su
   * foco se queda detras, en el panel: el Tab siguiente recorre la conversacion
   * tapada por el modal, y al cerrar el foco se ha perdido.
   *
   * El panel grande NO atrapa el foco y esta bien que no lo haga: es un dialogo
   * no modal, se puede seguir usando el MES con el abierto. Este si es modal
   * --lleva aria-modal="true"-- y ese atributo es una promesa: al lector de
   * pantalla se le dice que lo de detras no existe. Si el Tab sale igual, la
   * promesa es mentira y el usuario acaba navegando a ciegas por una pagina que
   * su lector le dijo que estaba oculta.
   */
  ampliar(g: any, ev?: Event) {
    this.abrioElModal = (ev?.currentTarget as HTMLElement) || null;
    this.graficaAmpliada = {
      ...g,
      chart: {
        ...g.chart,
        height: 460,
        toolbar: { show: true },
        zoom: { enabled: true },
        defaultLocale: 'es',
        locales: [{ name: 'es', options: { toolbar: LOCALE_BARRA } }],
        // No puede ir en undefined: ApexCharts lee events.beforeMount sin
        // comprobar que exista y el modal saldria vacio.
        events: {},
      },
    };
    this.enfocar = 'cerrarModal';
  }

  /**
   * La barra de herramientas de ApexCharts son `div`s con un `title` y un
   * manejador de clic: se ven, pero con el teclado no se llega a ellos y un
   * lector de pantalla no los anuncia como botones. En el panel chico da igual
   * --ahi la barra esta apagada-- pero en el modal es lo unico que se puede
   * hacer con la grafica aparte de mirarla.
   *
   * Se les pone tabindex y role al vuelo, en el `mounted`, porque ese DOM lo
   * dibuja la libreria y no la plantilla. Enter y espacio los activa
   * `teclaEnBarra()`, colgado del modal.
   *
   * El estado del menu lo sigue `sincronizarMenu()`, avisado por un
   * MutationObserver sobre la clase `apexcharts-menu-open`.
   *
   * ponytail: depende de los nombres de clase de ApexCharts
   * (.apexcharts-menu-icon, .apexcharts-menu, .apexcharts-menu-item). Si un dia
   * los cambian, esto deja de aplicar en silencio y la barra vuelve a ser solo
   * visual. NO hay prueba que lo detecte --haria falta montar el componente y
   * una grafica de verdad-- asi que va anotado aqui: al subir ApexCharts, mirar
   * el modal con el teclado.
   */
  private accesibilizarBarra() {
    const caja = this.modalCaja?.nativeElement;
    const icono = caja?.querySelector<HTMLElement>('.apexcharts-menu-icon');
    const menu = caja?.querySelector<HTMLElement>('.apexcharts-menu');
    if (!caja || !icono || !menu) return;   // todavia no hay barra

    // --- lo que no cambia, una sola vez ---------------------------------
    // Idempotente a proposito: si la libreria redibuja, la siguiente pasada lo
    // vuelve a poner.
    if (icono.getAttribute('tabindex') !== '0') {
      // El dibujo no lo lee nadie: para eso esta la tabla con los mismos
      // numeros, que va debajo. Se esconde el SVG, no el contenedor -- si se
      // esconde el contenedor se lleva por delante la barra, que si hay que
      // anunciar.
      caja.querySelector('.apexcharts-svg')?.setAttribute('aria-hidden', 'true');

      icono.setAttribute('tabindex', '0');
      icono.setAttribute('role', 'button');
      icono.setAttribute('aria-haspopup', 'menu');
      icono.setAttribute('aria-label', icono.getAttribute('title') || 'Menu');
      menu.setAttribute('role', 'menu');
      caja.querySelectorAll<HTMLElement>('.apexcharts-menu-item')
        .forEach((opcion) => opcion.setAttribute('role', 'menuitem'));
    }

    // --- y quien vigila cuando el menu se abre o se cierra ---------------
    // Un MutationObserver y NO el ciclo de deteccion de cambios: ng-apexcharts
    // monta y dibuja dentro de `runOutsideAngular` (lo dice su fuente), asi que
    // los clics que atiende la propia libreria NO disparan deteccion de
    // cambios. Con el teclado si funcionaba --ese camino pasa por un binding de
    // Angular-- pero al cerrar el menu con el raton el estado se quedaba viejo:
    // menu cerrado con aria-hidden="false".
    //
    // Se vigila la CAJA del modal con `subtree`, no el `.apexcharts-menu`: ese
    // nodo lo recrea la libreria al redibujar, y el observador se quedaba
    // mirando el elemento viejo -- el menu se abria y la sincronizacion no se
    // enteraba. La caja es nuestra y vive lo que vive el modal.
    if (!this.vigilanteDelMenu) {
      this.vigilanteDelMenu = new MutationObserver(() => this.sincronizarMenu());
      this.vigilanteDelMenu.observe(caja, { attributes: true, attributeFilter: ['class'], subtree: true });
    }
    this.sincronizarMenu();
  }

  /**
   * El menu cerrado NO existe: ni para el lector de pantalla ni para el Tab.
   *
   * Cerrado no es `display: none` --es `opacity: 0` con `pointer-events: none`--
   * asi que sus tres opciones siguen ocupando sitio Y siguen en el arbol de
   * accesibilidad. A la vista desaparecen; a un lector se le seguian anunciando
   * tres "menuitem" que no se pueden usar.
   */
  private sincronizarMenu() {
    const caja = this.modalCaja?.nativeElement;
    const icono = caja?.querySelector<HTMLElement>('.apexcharts-menu-icon');
    const menu = caja?.querySelector<HTMLElement>('.apexcharts-menu');
    if (!caja || !icono || !menu) return;

    const abierto = menu.classList.contains('apexcharts-menu-open');
    const oculto = abierto ? 'false' : 'true';
    if (menu.getAttribute('aria-hidden') === oculto) return;   // ya estaba asi

    // Antes de esconderlo: si el foco esta dentro --se acaba de elegir una
    // opcion-- se devuelve al icono, que es de donde salio. Poner aria-hidden
    // sobre el ancestro del elemento enfocado es el error que el propio
    // navegador avisa en consola, y ademas deja el foco en la nada.
    if (!abierto && menu.contains(document.activeElement)) icono.focus();

    menu.setAttribute('aria-hidden', oculto);
    icono.setAttribute('aria-expanded', abierto ? 'true' : 'false');
    caja.querySelectorAll<HTMLElement>('.apexcharts-menu-item')
      .forEach((opcion) => opcion.setAttribute('tabindex', abierto ? '0' : '-1'));
  }

  /** Enter y espacio activan la barra de ApexCharts, que solo escucha clics. */
  teclaEnBarra(ev: KeyboardEvent) {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    const destino = ev.target as HTMLElement | null;
    if (!destino?.closest?.('.apexcharts-toolbar')) return;
    ev.preventDefault();
    destino.click();
  }

  /** Si el componente muere con el modal abierto (un logout navega a /login y
   *  el *ngIf lo tumba), el observador no puede quedarse vivo. */
  ngOnDestroy() {
    this.vigilanteDelMenu?.disconnect();
    this.vigilanteDelMenu = null;
  }

  cerrarAmpliada() {
    this.vigilanteDelMenu?.disconnect();
    this.vigilanteDelMenu = null;
    this.graficaAmpliada = null;
    // El boton sigue en el DOM (el modal es lo que desaparece), asi que aqui si
    // se puede enfocar directo, sin esperar al ciclo de deteccion de cambios.
    this.abrioElModal?.focus();
    this.abrioElModal = null;
  }

  /**
   * El Tab da la vuelta dentro del modal en vez de salirse.
   *
   * Va en el documento y no en el propio modal a proposito: si el foco ya se
   * escapo --por un clic en la pagina de detras, o porque el navegador lo dejo
   * en el <body>-- un manejador colgado del modal ya no recibiria la tecla, que
   * es justo cuando hace falta. Por eso tambien se trata "el foco no esta
   * dentro" como el caso de dar la vuelta.
   *
   * `getClientRects()` y no `offsetParent`: el segundo miente con los elementos
   * posicionados, y aqui todo el modal es posicionado.
   */
  @HostListener('document:keydown', ['$event'])
  atraparTab(ev: KeyboardEvent) {
    if (!this.graficaAmpliada || ev.key !== 'Tab') return;

    const caja = this.modalCaja?.nativeElement;
    if (!caja) return;

    const enfocables = Array.from(
      caja.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
    ).filter((el) => !el.hasAttribute('disabled') && seVe(el));

    const destino = siguienteFoco(enfocables, document.activeElement as HTMLElement | null, ev.shiftKey);
    if (destino) {
      ev.preventDefault();
      destino.focus();
    }
  }

  /**
   * Se anota si el usuario esta al final antes de que llegue nada. 40 px de
   * holgura: pegado no es exactamente 0 -- una linea a medio pixel y el chat
   * dejaria de seguir la conversacion sin que nadie entienda por que.
   */
  alDesplazar() {
    const el = this.cuerpo?.nativeElement;
    if (el) this.pegadoAbajo = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
  }

  /**
   * Al fondo. Con setTimeout y no en el ciclo de deteccion de cambios porque lo
   * que hace crecer el mensaje -- la tabla, y sobre todo la grafica -- se pinta
   * despues; ver el comentario de `aApex`. Las graficas vuelven a llamar aqui
   * cuando ApexCharts termina.
   */
  private bajar(forzar = false) {
    if (!forzar && !this.pegadoAbajo) return;
    setTimeout(() => {
      const el = this.cuerpo?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    }, 50);
  }

  async enviar() {
    const pregunta = this.texto.trim();
    if (!pregunta || this.enviando) return;

    // El historial que viaja es el de ANTES de esta pregunta: el backend le
    // agrega el turno nuevo. Mandarlo dos veces confunde al modelo.
    const historial = this.mensajes.slice();
    this.mensajes.push({ role: 'user', content: pregunta });
    this.texto = '';
    // Vuelve al renglon unico. No vale ajustarAlto(): ngModel aun no ha escrito
    // el valor vacio en el DOM y scrollHeight seguiria midiendo la pregunta.
    if (this.entrada) this.entrada.nativeElement.style.height = '';
    this.enviando = true;
    // La pregunta propia baja siempre, haya estado donde haya estado: el usuario
    // acaba de escribirla y espera verla.
    this.pegadoAbajo = true;
    this.bajar(true);

    const respuesta = await this.ai.chat(pregunta, historial);

    this.mensajes.push({
      role: 'assistant',
      content: respuesta.texto,
      html: aHtml(respuesta.texto),
      graficas: respuesta.graficas.map((g) => aApex(g, () => this.bajar())),
      reporte: respuesta.reporte,
    });
    this.enviando = false;
    this.bajar();
  }

  /** Un atajo es la pregunta ya escrita: se manda tal cual, sin pasar por el
   *  campo, que es lo que el usuario espera al pulsar algo que YA es una frase. */
  atajo(pregunta: string) {
    if (this.enviando) return;
    this.texto = pregunta;
    this.enviar();
  }

  /**
   * El campo nace de un renglon y no crecia solo: al escribir el segundo, el
   * primero se iba hacia arriba y se perdia de vista. Se recalcula el alto con
   * el contenido, hasta el max-height del CSS, y de ahi en adelante desplaza.
   *
   * `field-sizing: content` haria esto en una linea de CSS, pero no existe en el
   * WebKit de iOS -- o sea en la mitad de los clientes de este MES.
   */
  ajustarAlto() {
    const el = this.entrada?.nativeElement;
    if (!el) return;
    el.style.height = 'auto';          // primero encoge: si no, nunca baja
    el.style.height = `${el.scrollHeight}px`;
  }

  // Enter manda, Shift+Enter hace salto de linea.
  teclado(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.enviar();
    }
  }

  /**
   * El PDF se pide al pulsar, no al llegar la respuesta: generarlo son cinco
   * consultas, y la mayoria de las veces el usuario solo queria el numero.
   */
  async bajarReporte(m: { reporte?: AiReporte | null; bajando?: boolean }) {
    if (!m.reporte || m.bajando) return;
    m.bajando = true;
    const error = await this.ai.descargarReporte(m.reporte);
    m.bajando = false;
    if (error) {
      this.mensajes.push({ role: 'assistant', content: error, html: aHtml(error) });
      this.bajar();
    }
  }

  alternarMenu() {
    this.menu = !this.menu;
  }

  /**
   * Mismo gesto que "Eliminar" en el menu de un widget del dashboard, pero el
   * alcance NO es el mismo y por eso el texto de la confirmacion lo dice: un
   * widget sale de un tablero, esto quita el asistente de toda la compañia.
   */
  async eliminar() {
    this.menu = false;
    const seguro = await this.alerts.ShowAlert(
      '¿Eliminar el asistente para toda la compañía? Dejará de estar disponible para todos sus usuarios.',
      'Alerta', 'Atrás', 'Eliminar'
    );
    if (!seguro) return;

    const error = await this.ai.quitar();
    if (error) { this.alerts.Error(error); return; }
    this.abierto = false;
    this.oculto = true;
    this.alerts.Success('Asistente eliminado');
  }

  limpiar() {
    this.mensajes = [];
    this.graficaAmpliada = null;
    this.pegadoAbajo = true;
  }
}
