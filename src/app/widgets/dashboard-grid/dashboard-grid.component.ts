import {
  AfterViewInit, Component, ElementRef, EventEmitter, Input, NgZone, OnChanges, OnDestroy, Output, QueryList,
  SimpleChanges, ViewChild, ViewChildren, ViewEncapsulation, CUSTOM_ELEMENTS_SCHEMA,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { GridStack, GridItemHTMLElement, GridStackNode } from 'gridstack';
import { Subscription } from 'rxjs';
import { WidgetHostComponent } from '../widget-host/widget-host.component';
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

@Component({
  selector: 'app-dashboard-grid',
  standalone: true,
  imports: [CommonModule, WidgetHostComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  template: `
    <div class="grid-stack dashboard-grid" [class.dg-edit]="editMode" #gridEl>
      <div class="grid-stack-item" *ngFor="let w of widgets; trackBy: trackById" #item
        [attr.gs-id]="w.id" [attr.gs-x]="layoutOf(w).x" [attr.gs-y]="layoutOf(w).y"
        [attr.gs-w]="layoutOf(w).w" [attr.gs-h]="layoutOf(w).h" [attr.gs-min-w]="minW" [attr.gs-min-h]="minH">
        <div class="grid-stack-item-content">
          <select class="dg-move no-export" *ngIf="editMode && moveTargets.length > 1" title="Mover a otra sección" aria-label="Sección"
            (change)="onMove(w, $any($event.target))">
            <option *ngFor="let t of moveTargets" [value]="t.id ?? ''" [selected]="(t.id ?? null) === sectionId">{{ t.name }}</option>
          </select>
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
  @Input() refreshData = false;
  @Input() interceptEdit = true;
  @Input() orgSettings: OrgDashboardSettings | null = null;
  @Input() dashboardStyle: WidgetStyle | null = null;
  @Input() rangeOverride: string | null = null;
  /** Cambia → los widgets se vuelven a crear (recarga periódica del tablero). */
  @Input() reloadKey = 0;
  /** Separación entre widgets (px), según la densidad del tablero. */
  @Input() margin = GRID_MARGIN;

  /** Secciones a las que se puede mover un widget (Fase 4); vacío = sin selector. */
  @Input() moveTargets: { id: number | null; name: string }[] = [];
  /** Sección de esta cuadrícula (null = principal). */
  @Input() sectionId: number | null = null;

  @Output() layoutChange = new EventEmitter<GridLayoutItem[]>();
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
  private layouts = new Map<number, GridLayout>();
  private syncing = false;
  private itemsSub?: Subscription;
  private resizeTimer: any = null;
  private columnObserver?: ResizeObserver;
  private lastColumn = GRID_COLUMNS;

  constructor(private zone: NgZone) { }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['widgets']) this.computeLayouts();
    if (changes['editMode'] && this.grid) this.grid.setStatic(!this.editMode);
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
        cellHeight: GRID_CELL_HEIGHT,
        margin: this.margin,
        mode: 'top',
        staticGrid: !this.editMode,
        animate: true,
        columnOpts: { breakpoints: [{ w: 768, c: 1 }], layout: 'list' },
        resizable: { handles: 'e,se,s,sw,w' },
      }, this.gridEl.nativeElement);
      if (!grid) return;
      this.grid = grid;
      grid.on('change', () => this.onGridChange());
      grid.on('resizestop', () => this.onResized());
      this.lastColumn = grid.getColumn();
      // Al volver de 1 columna (móvil) a 12, gridstack no siempre restaura el acomodo exacto → se reaplica.
      this.columnObserver = new ResizeObserver(() => setTimeout(() => this.checkColumn()));
      this.columnObserver.observe(this.gridEl.nativeElement);
    });
    this.syncItems();
    this.itemsSub = this.items.changes.subscribe(() => this.syncItems());
  }

  ngOnDestroy() {
    this.itemsSub?.unsubscribe();
    this.columnObserver?.disconnect();
    clearTimeout(this.resizeTimer);
    this.grid?.destroy(false);
    this.grid = null;
  }

  trackById(_: number, w: any) { return w.id; }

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
    this.lastColumn = col;
  }

  private onGridChange() {
    // lastColumn distinto de 12 = gridstack acaba de cambiar de columnas (no es un cambio del usuario).
    if (this.syncing || this.lastColumn !== GRID_COLUMNS || !this.editMode || !this.grid || this.grid.getColumn() !== GRID_COLUMNS) return;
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
