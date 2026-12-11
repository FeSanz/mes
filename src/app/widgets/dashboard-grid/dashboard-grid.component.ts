import {
  AfterViewInit, ChangeDetectorRef, Component, ElementRef, EventEmitter, Input, NgZone, OnChanges, OnDestroy, Output, QueryList,
  SimpleChanges, ViewChild, ViewChildren, ViewEncapsulation, CUSTOM_ELEMENTS_SCHEMA,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { DDResizable, GridStack, GridItemHTMLElement, GridStackNode, Utils } from 'gridstack';

/**
 * Al redimensionar, gridstack suma lo desplazado a la altura buscando el contenedor con scroll
 * subiendo por `parentElement`; en Ionic es `.inner-scroll`, dentro del shadow DOM de `ion-content`,
 * y nunca lo encuentra: el widget no crecía más allá de lo visible aunque la página bajara.
 * Solo para el widget que se redimensiona (el arrastre usa su propio auto-scroll, `EdgeAutoScroll`).
 */
const GsUtils = Utils as any; // getScrollElement es @internal (no está en los tipos)
const baseScrollElement: (el?: HTMLElement) => HTMLElement = GsUtils.getScrollElement;
GsUtils.getScrollElement = (el?: HTMLElement) => {
  if (el?.classList?.contains('grid-stack-item')) {
    const inner = el.closest('ion-content')?.shadowRoot?.querySelector<HTMLElement>('.inner-scroll');
    if (inner) return inner;
  }
  return baseScrollElement(el);
};
/**
 * Asas laterales (solo ancho): gridstack suma al alto lo que la página se haya desplazado, con cualquier asa.
 * Al cambiar el ancho, si la página se movía (rueda, borde de la pantalla), el widget crecía o se encogía a lo alto
 * sin orden. Con las asas «e» y «w» el alto se queda como estaba. (2026-12-07)
 */
const ResizableProto = DDResizable.prototype as any; // _getChange es @internal
const baseGetChange = ResizableProto._getChange;
if (typeof baseGetChange === 'function' && !ResizableProto.__mesWidthOnly) {
  ResizableProto.__mesWidthOnly = true;
  ResizableProto._getChange = function (event: MouseEvent, dir: string) {
    const rect = baseGetChange.call(this, event, dir);
    if ((dir === 'e' || dir === 'w') && rect && this.originalRect) rect.height = this.originalRect.height;
    return rect;
  };
}
import { Subscription } from 'rxjs';
import { WidgetHostComponent } from '../widget-host/widget-host.component';
import { EdgeAutoScroll } from './edge-autoscroll';
import { OrgDashboardSettings } from '../widget-appearance';
import {
  GRID_CELL_HEIGHT, GRID_COLUMNS, GRID_MARGIN, GRID_MIN_H, GRID_MIN_W, GridLayout, readLayout, resolveLayouts,
} from '../widget-layout';

export interface GridLayoutItem extends GridLayout { dashboard_id: number; }

/**
 * Cuadrícula 2D de widgets (Fase 3) sobre gridstack.js.
 *  - Modo vista (por defecto): estática, sin arrastrar ni redimensionar.
 *  - Modo edición: arrastrar desde cualquier parte del widget y redimensionar ancho y alto.
 *  - Emite `layoutChange` con la foto completa del layout tras cada cambio del usuario (la página guarda).
 *  - En pantallas < 768 px apila en 1 columna (no se guarda ese acomodo).
 * Los items los dibuja Angular (*ngFor); gridstack solo los posiciona (makeWidget/removeWidget).
 */
import { WidgetStyle } from '../widget-style';
import { SCALE_STEPS, canFit, canScale, contentZoom, readScale, stepScale } from '../widget-scale';

// v2 (2026-12-07): cuerpo sin alto mínimo y pie oculto en celdas bajas; lo guardado antes ya no aplica.
const FIT_CACHE_KEY = 'dashFit2';
const FIT_CACHE_MS = 24 * 3600 * 1000;

@Component({
  selector: 'app-dashboard-grid',
  standalone: true,
  imports: [CommonModule, WidgetHostComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  template: `
    <div class="grid-stack dashboard-grid" [class.dg-edit]="editMode" [class.dg-movable]="movable" [class.dg-main]="sectionId === null" #gridEl>
      <div class="grid-stack-item" *ngFor="let w of widgets; trackBy: trackById" #item
        [attr.gs-id]="w.id" [attr.gs-x]="layoutOf(w).x" [attr.gs-y]="layoutOf(w).y"
        [attr.gs-w]="layoutOf(w).w" [attr.gs-h]="layoutOf(w).h" [attr.gs-min-w]="minW" [attr.gs-min-h]="minH"
        [attr.data-sticky]="isSticky(w) ? '' : null">
        <div class="grid-stack-item-content" [style.--wz]="zoomOf(w)">
          <!-- Asa para mover (6 puntos, arriba al centro): aparece al pasar el mouse. Siempre en el DOM: gridstack la busca al crear el widget. -->
          <div class="dg-grip no-export" title="Mover" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
          <div class="dg-tools no-export" *ngIf="editMode">
            <select class="dg-move" *ngIf="moveTargets.length > 1" title="Mover a otra sección" aria-label="Sección"
              (change)="onMove(w, $any($event.target))">
              <option *ngFor="let t of moveTargets" [value]="t.id ?? ''" [selected]="(t.id ?? null) === sectionId">{{ t.name }}</option>
            </select>
            <div class="dg-scale" *ngIf="scalable(w)" title="Tamaño del contenido">
              <button type="button" (click)="bump(w, -1)" [disabled]="scaleOf(w) <= minScale" aria-label="Reducir contenido">−</button>
              <span>{{ scaleOf(w) }}%</span>
              <button type="button" (click)="bump(w, 1)" [disabled]="scaleOf(w) >= maxScale" aria-label="Agrandar contenido">+</button>
            </div>
          </div>
          <app-widget-host [widget]="w.jsonParams" [refreshData]="refreshData" [interceptEdit]="interceptEdit" [fill]="true" [orgSettings]="orgSettings" [dashboardStyle]="dashboardStyle" [rangeOverride]="rangeOverride" [reloadKey]="reloadKey"
            (remove)="remove.emit(w.jsonParams['dashboard_id'])" (duplicate)="duplicate.emit(w.jsonParams['dashboard_id'])"
            (edit)="edit.emit(w)">
          </app-widget-host>
        </div>
      </div>
    </div>
  `,
  styleUrls: ['./dashboard-grid.component.scss'],
})
export class DashboardGridComponent implements AfterViewInit, OnChanges, OnDestroy {
  /** Widgets de la página (normalizeLegacy). */
  @Input() widgets: any[] = [];
  @Input() editMode = false;
  /** Mover (asa de 6 puntos) y redimensionar (esquinas y lados) al pasar el mouse, sin modo «Organizar». (2026-12-11) */
  @Input() hoverEdit = false;
  get movable(): boolean { return this.editMode || this.hoverEdit; }
  @Input() refreshData = false;
  @Input() interceptEdit = true;
  @Input() orgSettings: OrgDashboardSettings | null = null;
  @Input() dashboardStyle: WidgetStyle | null = null;
  @Input() rangeOverride: string | null = null;
  /** Cambia → los widgets se vuelven a crear (recarga periódica del tablero). */
  @Input() reloadKey = 0;
  /** Separación entre widgets (px), según la densidad del tablero. */
  @Input() margin = GRID_MARGIN;

  /** Alto de fila (px). La página lo baja en pantallas con poca altura; el contenido se reduce igual. */
  @Input() cellHeight = GRID_CELL_HEIGHT;
  /** En una columna (móvil) la fila no baja de la altura base: con filas compactas los widgets quedaban recortados. */
  private oneCol = false;
  private get cell(): number { return this.oneCol ? Math.max(this.cellHeight || GRID_CELL_HEIGHT, GRID_CELL_HEIGHT) : this.cellHeight; }
  /** Secciones a las que se puede mover un widget (Fase 4); vacío = sin selector. */
  @Input() moveTargets: { id: number | null; name: string }[] = [];
  /** Sección de esta cuadrícula (null = principal). */
  @Input() sectionId: number | null = null;

  @Output() layoutChange = new EventEmitter<GridLayoutItem[]>();
  @Output() scaleChange = new EventEmitter<{ widget: any; scale: number }>();
  @Output() move = new EventEmitter<{ widget: any; sectionId: number | null; layout: GridLayout }>();
  @Output() resized = new EventEmitter<void>();
  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  @Output() edit = new EventEmitter<any>();

  @ViewChild('gridEl', { static: true }) gridEl!: ElementRef<HTMLElement>;
  @ViewChildren('item') items!: QueryList<ElementRef<GridItemHTMLElement>>;

  readonly minW = GRID_MIN_W;
  readonly minH = GRID_MIN_H;
  private grid: GridStack | null = null;
  /** Desplaza la página al arrastrar/redimensionar cerca del borde superior o inferior. */
  private autoScroll = new EdgeAutoScroll();
  /** Lo último que se tomó fue un asa lateral (este/oeste). */
  private sideHandle = false;
  private layouts = new Map<number, GridLayout>();
  private syncing = false;
  private itemsSub?: Subscription;
  private resizeTimer: any = null;
  private columnObserver?: ResizeObserver;
  private lastColumn = GRID_COLUMNS;

  /** Ajuste a la caja por widget (≤ 1): se reduce el contenido que no cabe, a lo alto o a lo ancho. */
  private fit = new Map<number, number>();
  private fitTimers: any[] = [];

  constructor(private zone: NgZone, private cdr: ChangeDetectorRef) { }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['widgets']) this.computeLayouts();
    if ((changes['editMode'] || changes['hoverEdit']) && this.grid) {
      this.grid.setStatic(!this.movable); this.grid.setAnimation(this.editMode);
      // El espacio libre de «organizar» (CSS) entra o sale de la cuadrícula cuando Angular ya cambió la clase
      setTimeout(() => (this.grid as any)?._updateContainerHeight?.());
    }
    if (changes['cellHeight'] && this.grid && !changes['cellHeight'].firstChange) {
      const h = this.cell;
      this.zone.runOutsideAngular(() => this.grid?.cellHeight(h));
      this.onResized();
      this.refitSoon();
    }
    if ((changes['widgets'] || changes['reloadKey']) && this.grid) this.scheduleFit();
    if (changes['margin'] && this.grid && !changes['margin'].firstChange) {
      const m = this.margin;
      this.zone.runOutsideAngular(() => this.grid?.margin(m));
      this.onResized();
    }
  }

  ngAfterViewInit() {
    // gridstack escucha mousemove/resize: fuera de la zona para no disparar detección de cambios por cada evento.
    this.zone.runOutsideAngular(() => {
      const grid = GridStack.init({
        column: GRID_COLUMNS,
        cellHeight: this.cellHeight,
        margin: this.margin,
        // Colocación libre (2026-12-07): cada widget se queda donde se suelta (con huecos arriba o a los lados);
        // si cae sobre otro, ese baja en lugar de intercambiarse. Antes ('top') todo subía al primer hueco.
        mode: 'float',
        staticGrid: !this.movable,
        animate: this.editMode,   // solo al organizar: al cargar, los widgets aparecen ya en su sitio y tamaño
        columnOpts: { breakpoints: [{ w: 768, c: 1 }], layout: 'list' },
        // Solo las 4 esquinas (como «recortar»); arriba al centro queda el asa de mover (solo desde ahí se arrastra).
        resizable: { handles: 'nw,ne,se,sw' },
        draggable: { handle: '.dg-grip' },
      }, this.gridEl.nativeElement);
      if (!grid) return;
      this.grid = grid;
      grid.on('change', () => this.onGridChange());
      grid.on('resizestop', () => { this.onResized(); this.scheduleFit(true); });
      // Al arrastrar/redimensionar: espacio libre debajo para poder crecer o bajar el último widget.
      // Con un asa lateral solo cambia el ancho: la página no se desplaza sola ni se abre espacio debajo.
      const noteHandle = (e: Event) => { this.sideHandle = !!(e.target as HTMLElement | null)?.closest?.('.ui-resizable-e, .ui-resizable-w'); };
      for (const t of ['mousedown', 'touchstart', 'pointerdown']) this.gridEl.nativeElement.addEventListener(t, noteHandle, { capture: true, passive: true });
      grid.on('dragstart resizestart', (ev: Event) => {
        if (ev?.type === 'resizestart' && this.sideHandle) return;
        const el = this.gridEl.nativeElement;
        // Espacio libre real debajo del último widget: filas de la cuadrícula (se puede soltar ahí).
        // gridstack toma el min-height del CSS como filas mínimas (el inline lo borra él).
        el.style.setProperty('--dg-base', el.offsetHeight + 'px');
        el.classList.add('dg-growing');
        (grid as any)._updateContainerHeight?.();
        this.autoScroll.start(el);
      });
      grid.on('dragstop resizestop', () => {
        this.autoScroll.stop();
        const el = this.gridEl.nativeElement;
        el.classList.remove('dg-growing');
        (grid as any)._updateContainerHeight?.();
      });
      this.lastColumn = grid.getColumn();
      setTimeout(() => this.checkColumn());
      // Al volver de 1 columna (móvil) a 12, gridstack no siempre restaura el acomodo exacto → se reaplica.
      this.columnObserver = new ResizeObserver(() => setTimeout(() => { this.checkColumn(); this.onWidthChange(); }));
      this.columnObserver.observe(this.gridEl.nativeElement);
    });
    this.syncItems();
    this.preloadFit();
    this.itemsSub = this.items.changes.subscribe(() => { this.syncItems(); this.preloadFit(); this.scheduleFit(); });
    this.scheduleFit();
  }

  ngOnDestroy() {
    this.autoScroll.stop();
    this.fitTimers.forEach(t => clearTimeout(t));
    clearTimeout(this.refitTimer);
    this.itemsSub?.unsubscribe();
    this.columnObserver?.disconnect();
    clearTimeout(this.resizeTimer);
    this.grid?.destroy(false);
    this.grid = null;
  }

  /** Banner, imagen y separador: se quedan arriba al desplazarse cuando la barra del tablero está oculta. */
  isSticky(w: any): boolean { return ['banner', 'image', 'separator'].includes(w?.jsonParams?.widgetType); }
  trackById(_: number, w: any) { return w.id; }

  readonly minScale = SCALE_STEPS[0];
  readonly maxScale = SCALE_STEPS[SCALE_STEPS.length - 1];
  scalable(w: any) { return canScale(w.jsonParams?.['widgetType']); }
  scaleOf(w: any) { return readScale(w.jsonParams?.['contentScale']); }
  zoomOf(w: any) {
    const z = contentZoom(w.jsonParams?.['widgetType'], w.jsonParams?.['contentScale'], this.cell);
    return Math.round(z * (this.fit.get(w.id) ?? 1) * 100) / 100;
  }
  bump(w: any, dir: -1 | 1) {
    const next = stepScale(w.jsonParams?.['contentScale'], dir);
    if (next === this.scaleOf(w)) return;
    this.fit.delete(w.id);
    this.forgetFit(w);
    this.scaleChange.emit({ widget: w, scale: next });
    this.scheduleFit();
  }

  private lastWidth = 0;
  private refitTimer: any = null;

  /** La cuadrícula cambió de ancho (ventana, menú lateral, pantalla): se recalcula el ajuste desde cero. */
  private onWidthChange() {
    const width = this.gridEl?.nativeElement.clientWidth || 0;
    if (Math.abs(width - this.lastWidth) < 4) return;
    this.lastWidth = width;
    this.refitSoon();
  }

  /** Recalcula desde cero cuando el tamaño ya se asentó (ancho y alto de fila cambian con unos ms de diferencia). */
  private refitSoon() {
    this.fitTimers.forEach(t => clearTimeout(t));
    clearTimeout(this.refitTimer);
    this.refitTimer = setTimeout(() => this.scheduleFit(true, true), 400);
  }

  /** El contenido llega después (datos, gráficas): se revisa varias veces tras cada cambio. */
  private scheduleFit(reset = false, now = false) {
    if (reset && this.fit.size) { this.fit.clear(); this.cdr.detectChanges(); }
    if (now) requestAnimationFrame(() => this.runFit());
    this.fitTimers.forEach(t => clearTimeout(t));
    // La primera pasada va enseguida (antes de que se note); las demás cubren datos que llegan tarde.
    this.fitTimers = [60, 300, 1500, 4000].map(ms => setTimeout(() => this.runFit(0, ms === 4000), ms));
  }

  // ---- Ajuste recordado (2026-12-04): el widget se dibuja ya con su tamaño final, sin encogerse a la vista ----
  private fitKey(w: any): string {
    const l = this.layoutOf(w);
    const width = Math.round((this.gridEl?.nativeElement.clientWidth || 0) / 24);
    return [w.id, l.w, l.h, this.cell, width, w.jsonParams?.['contentScale'] || ''].join(':');
  }
  private static readFitCache(): Record<string, [number, number]> {
    try { return JSON.parse(localStorage.getItem(FIT_CACHE_KEY) || '{}') || {}; } catch { return {}; }
  }
  /** Aplica de inmediato el ajuste que se calculó la última vez con este mismo tamaño. */
  private preloadFit() {
    if (!this.widgets?.length || !this.gridEl?.nativeElement.clientWidth) return;
    const cache = DashboardGridComponent.readFitCache();
    const now = Date.now();
    let changed = false;
    for (const w of this.widgets) {
      if (this.fit.has(w.id) || !this.scalable(w)) continue;
      const hit = cache[this.fitKey(w)];
      if (hit && now - hit[1] < FIT_CACHE_MS && hit[0] < 1 && hit[0] >= 0.5) { this.fit.set(w.id, hit[0]); changed = true; }
    }
    if (changed) this.cdr.detectChanges();
  }
  private storeFit() {
    if (!this.widgets?.length || !this.gridEl?.nativeElement.clientWidth) return;
    try {
      const cache = DashboardGridComponent.readFitCache();
      const now = Date.now();
      for (const k of Object.keys(cache)) if (now - cache[k][1] > FIT_CACHE_MS) delete cache[k];
      for (const w of this.widgets) {
        const k = this.fitKey(w), v = this.fit.get(w.id);
        if (v !== undefined && v < 1) cache[k] = [v, now]; else delete cache[k];
      }
      const keys = Object.keys(cache);
      if (keys.length > 600) keys.sort((a, b) => cache[a][1] - cache[b][1]).slice(0, keys.length - 600).forEach(k => delete cache[k]);
      localStorage.setItem(FIT_CACHE_KEY, JSON.stringify(cache));
    } catch { /* sin espacio: no pasa nada */ }
  }
  private forgetFit(w: any) {
    try {
      const cache = DashboardGridComponent.readFitCache();
      const prefix = w.id + ':';
      let hit = false;
      for (const k of Object.keys(cache)) if (k.startsWith(prefix)) { delete cache[k]; hit = true; }
      if (hit) localStorage.setItem(FIT_CACHE_KEY, JSON.stringify(cache));
    } catch { /* nada */ }
  }

  private bodyOf(content: Element): HTMLElement | null {
    return content.querySelector<HTMLElement>('ion-card.shell > .shell-body')
      || content.querySelector<HTMLElement>(':scope > app-widget-host > .wa > * > ion-card > :not(ion-toolbar):not(ion-modal):not(ion-popover)');
  }

  /** Reduce (nunca agranda) el zoom de los widgets cuyo contenido se pasa de su caja. */
  private runFit(round = 0, last = false) {
    if (!this.items) return;
    const byId = new Map<number, any>((this.widgets || []).map(w => [Number(w.id), w]));
    let changed = false;
    for (const ref of this.items) {
      const el = ref.nativeElement;
      const w = byId.get(Number(el.getAttribute('gs-id')));
      if (!w || !this.scalable(w) || !canFit(w.jsonParams?.['widgetType'])) continue;
      const content = el.querySelector('.grid-stack-item-content');
      const body = content && this.bodyOf(content);
      if (!body || !body.clientHeight || !body.scrollHeight || !body.clientWidth || !body.scrollWidth) continue;
      // Lo que no quepa a lo alto o a lo ancho: así no queda barra de desplazamiento dentro del widget.
      // Basta 1 px de más para que aparezca la barra.
      if (body.scrollHeight <= body.clientHeight + 1 && body.scrollWidth <= body.clientWidth + 1) continue;
      const ratio = Math.min(body.clientHeight / body.scrollHeight, body.clientWidth / body.scrollWidth);
      const prev = this.fit.get(w.id) ?? 1;
      const next = Math.max(0.5, Math.floor(prev * ratio * 100) / 100);
      if (next < prev) { this.fit.set(w.id, next); changed = true; }
    }
    if (changed) {
      this.cdr.detectChanges();
      if (round < 4) { setTimeout(() => this.runFit(round + 1, last), round === 0 ? 30 : 150); return; }   // el contenido se reacomoda con el nuevo zoom
    }
    if (last) this.storeFit();
  }

  onMove(w: any, select: HTMLSelectElement) {
    const v = select.value;
    const target = v === '' ? null : Number(v);
    select.value = this.sectionId === null ? '' : String(this.sectionId);   // se queda igual hasta que la página confirme
    if (target !== this.sectionId) this.move.emit({ widget: w, sectionId: target, layout: this.layoutOf(w) });
  }

  layoutOf(w: any): GridLayout {
    return this.layouts.get(w.id) || { x: 0, y: 0, w: 4, h: 9 };
  }

  /** Foto del layout actual (12 columnas). */
  snapshot(): GridLayoutItem[] {
    return this.widgets.map(w => ({ dashboard_id: w.id, ...this.layoutOf(w) }));
  }

  /** Posición/tamaño: lo que muestra la cuadrícula > lo guardado > acomodo en flujo para el resto. */
  private computeLayouts() {
    const next = new Map<number, GridLayout>();
    const unplaced: any[] = [];
    for (const w of this.widgets || []) {
      const known = this.layouts.get(w.id);
      if (known) next.set(w.id, known);
      else unplaced.push(w);
    }
    if (unplaced.length) {
      if (next.size === 0) {
        resolveLayouts(unplaced).layouts.forEach((l, id) => next.set(id, l));
      } else {
        // Widgets que llegan después (alta, duplicado): su layout guardado o debajo de todo.
        let bottom = [...next.values()].reduce((m, l) => Math.max(m, l.y + l.h), 0);
        for (const w of unplaced) {
          const saved = readLayout(w.jsonParams);
          const l = saved || { ...resolveLayouts([w]).layouts.get(w.id)!, y: bottom };
          next.set(w.id, l);
          bottom = Math.max(bottom, l.y + l.h);
        }
      }
    }
    this.layouts = next;
  }

  /** Alinea gridstack con lo que dibujó Angular. */
  private syncItems() {
    const grid = this.grid;
    if (!grid) return;
    const els = this.items.map(r => r.nativeElement);
    const present = new Set(els);
    this.syncing = true;
    try {
      grid.batchUpdate();
      for (const node of [...grid.engine.nodes]) {
        if (node.el && !present.has(node.el)) grid.removeWidget(node.el, false, false);
      }
      for (const el of els) if (!el.gridstackNode) grid.makeWidget(el);
      grid.batchUpdate(false);
    } finally {
      this.syncing = false;
    }
    this.captureLayouts();
  }

  private captureLayouts() {
    if (!this.grid || this.grid.getColumn() !== GRID_COLUMNS) return; // no guardar el acomodo de 1 columna
    for (const node of this.grid.engine.nodes as GridStackNode[]) {
      const id = Number(node.id);
      if (Number.isFinite(id)) this.layouts.set(id, { x: node.x ?? 0, y: node.y ?? 0, w: node.w ?? 1, h: node.h ?? 1 });
    }
  }

  private checkColumn() {
    const grid = this.grid;
    if (!grid) return;
    const col = grid.getColumn();
    if (col === GRID_COLUMNS && this.lastColumn !== GRID_COLUMNS) {
      this.syncing = true;
      try {
        grid.batchUpdate();
        for (const node of grid.engine.nodes as GridStackNode[]) {
          const l = this.layouts.get(Number(node.id));
          if (l && node.el) grid.update(node.el, { x: l.x, y: l.y, w: l.w, h: l.h });
        }
        grid.batchUpdate(false);
      } finally {
        this.syncing = false;
      }
    }
    const one = col === 1;
    if (one !== this.oneCol) {
      this.oneCol = one;
      const h = this.cell;
      this.zone.runOutsideAngular(() => grid.cellHeight(h));
      this.cdr.detectChanges();
      this.scheduleFit(true);
      if (one) for (const ms of [700, 3000]) setTimeout(() => this.tightenDiagrams(), ms);
    }
    if (col !== this.lastColumn) this.scheduleFit(true);
    this.lastColumn = col;
  }

  /**
   * Una columna (móvil): un diagrama apaisado (SCADA) no necesita la altura que tiene en escritorio;
   * se baja a la que pide su proporción. Al volver a 12 columnas, checkColumn restaura lo guardado.
   */
  private tightenDiagrams() {
    const grid = this.grid;
    if (!grid || !this.oneCol || this.editMode) return;
    for (const node of grid.engine.nodes as GridStackNode[]) {
      const el = node.el;
      // Texto: en una columna el renglón se parte más y no cabía; la tarjeta crece hasta mostrarlo completo.
      const card = el?.querySelector('app-text-widget ion-card') as HTMLElement | null;
      const extra = card ? card.scrollHeight - card.clientHeight : 0;
      if (el && card && extra > 2) {
        const zoom = card.offsetHeight ? card.getBoundingClientRect().height / card.offsetHeight || 1 : 1;
        const h = (node.h || 0) + Math.ceil(extra * zoom / this.cell);
        this.zone.runOutsideAngular(() => grid.update(el, { h }));
        continue;
      }
      const vb = el?.querySelector('svg.scada-svg')?.getAttribute('viewBox')?.split(/\s+/).map(Number);
      if (!el || !vb || vb.length !== 4 || !(vb[2] > 0) || !(vb[3] > 0)) continue;
      const h = Math.max(this.minH, Math.ceil((el.clientWidth * vb[3] / vb[2] + 72) / this.cell));
      if (h < (node.h || 0)) this.zone.runOutsideAngular(() => grid.update(el, { h }));
    }
  }

  private onGridChange() {
    // lastColumn distinto de 12 = gridstack acaba de cambiar de columnas (no es un cambio del usuario).
    if (this.syncing || this.lastColumn !== GRID_COLUMNS || !this.movable || !this.grid || this.grid.getColumn() !== GRID_COLUMNS) return;
    this.captureLayouts();
    const snap = this.snapshot();
    this.zone.run(() => this.layoutChange.emit(snap));
  }

  private onResized() {
    clearTimeout(this.resizeTimer);
    this.resizeTimer = setTimeout(() => {
      // ApexCharts y otros widgets se redibujan con el evento global de resize.
      window.dispatchEvent(new Event('resize'));
      this.zone.run(() => this.resized.emit());
    }, 80);
  }
}
