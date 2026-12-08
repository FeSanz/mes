import {
  Component, ComponentRef, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges,
  ViewChild, ViewContainerRef, CUSTOM_ELEMENTS_SCHEMA, ChangeDetectorRef, Inject, ElementRef, NgZone,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonCard, IonCardContent, IonSkeletonText, IonIcon, IonButton } from '@ionic/angular/standalone';
import { Subscription } from 'rxjs';
import { addIcons } from 'ionicons';
import { alertCircleOutline, trashOutline, pause, play } from 'ionicons/icons';
import { WIDGET_LIVE, WidgetLive } from '../widget-live';
import { getWidgetDefinition } from '../widget-registry';
import { WidgetDefinition } from '../widget-types';
import { EffectiveAppearance, OrgDashboardSettings, resolveAppearance, bgTone } from '../widget-appearance';
import { WidgetStyle, mergeStyles, styleToCss } from '../widget-style';
import { withDashboardRange } from '../dashboard-range';

/**
 * Dibuja un widget a partir del catálogo (reemplaza el ngSwitch de la página).
 * - Carga perezosa del componente del tipo.
 * - Pasa `data` (jsonParams) y, si aplica, `refreshData`.
 * - Reenvía `remove`, `duplicate` y `edit` del widget.
 * - Si `widget` cambia de referencia (p.ej. tras guardar en el editor), recrea el widget.
 * - Estados comunes: cargando, tipo no soportado, error de carga.
 */
@Component({
  selector: 'app-widget-host',
  standalone: true,
  imports: [CommonModule, IonCard, IonCardContent, IonSkeletonText, IonIcon, IonButton],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [{ provide: WIDGET_LIVE, useClass: WidgetLive }],
  template: `
    <!-- Apariencia (tema, redondeo, encabezado, título): clases/variables leídas por global.scss -->
    <div class="wa" [class.wa-dark]="ap.theme === 'dark'" [class.wa-header-none]="ap.headerStyle === 'none'"
      [class.wa-title-center]="ap.titleAlign === 'center'" [class.wa-custom-bg]="!!ap.widgetBg" [class.wa-on-light]="onLight"
      [style.--wa-radius]="ap.cardRadius + 'px'" [style.--wa-bg]="ap.widgetBg || null"
      [ngClass]="ws.classes" [style]="ws.vars">
    <ion-card *ngIf="state === 'loading'" class="host-state">
      <ion-card-content>
        <ion-skeleton-text [animated]="true" style="width: 40%; height: 18px"></ion-skeleton-text>
        <ion-skeleton-text [animated]="true" style="width: 100%; height: 160px; margin-top: 12px"></ion-skeleton-text>
      </ion-card-content>
    </ion-card>
    <ion-card *ngIf="state === 'unsupported' || state === 'error'" class="host-state host-error">
      <ion-card-content>
        <ion-icon name="alert-circle-outline"></ion-icon>
        <div>
          <strong>{{ widget['name'] || 'Widget' }}</strong>
          <p *ngIf="state === 'unsupported'">Tipo de widget no soportado: "{{ widget['widgetType'] }}"</p>
          <p *ngIf="state === 'error'">No se pudo cargar el widget. Recarga la página.</p>
        </div>
        <ion-button *ngIf="allowRemove" fill="clear" color="danger" (click)="remove.emit(widget['dashboard_id'])">
          <ion-icon slot="icon-only" name="trash-outline"></ion-icon>
        </ion-button>
      </ion-card-content>
    </ion-card>
    <ng-container #outlet></ng-container>
    <!-- Pausa del tiempo real de ESTE widget (aparece al pasar el cursor; fija mientras está en pausa) -->
    <button *ngIf="pausable && state === 'ready'" type="button" class="wl-btn no-export" [class.wl-on]="live.paused"
      (click)="togglePause($event)" [title]="live.paused ? 'Reanudar tiempo real' : 'Pausar tiempo real'"
      [attr.aria-label]="live.paused ? 'Reanudar tiempo real' : 'Pausar tiempo real'">
      <ion-icon [name]="live.paused ? 'play' : 'pause'"></ion-icon>
      <span *ngIf="live.paused">En pausa · {{ live.since | date: 'HH:mm' }}</span>
    </button>
    </div>
  `,
  styles: [`
    /* display: contents → el host no ocupa caja propia; el widget queda en el layout igual que con el
       ngSwitch anterior (si fuera block, el scale(.8) de monitoring.page.scss lo encogería). */
    :host { display: contents; }
    .wa { display: contents; }
    .host-state { margin: 10px; }
    .host-error ion-card-content { display: flex; align-items: center; gap: 12px; }
    .host-error ion-icon { font-size: 28px; color: var(--ion-color-warning); flex-shrink: 0; }
    .host-error div { flex: 1; }
    .host-error p { margin: 4px 0 0; color: var(--ion-color-medium); }
  `],
})
export class WidgetHostComponent implements OnInit, OnChanges, OnDestroy {
  /** jsonParams del widget (misma forma que recibían los componentes). */
  @Input({ required: true }) widget!: Record<string, any>;
  @Input() refreshData = false;
  /** Si es true, la acción "Editar" del widget se reenvía como `edit` (editor genérico). */
  @Input() interceptEdit = true;
  /** Mostrar botón eliminar en tarjetas de error. */
  @Input() allowRemove = true;
  /** Vista previa (editor): los widgets nuevos ocultan su menú. */
  @Input() preview = false;
  /** Dentro de la cuadrícula 2D: los tipos con `acceptsFill` ocupan todo el alto de su celda. */
  @Input() fill = false;
  /** Ajustes generales de la organización (tema, redondeo, encabezado por defecto...). */
  @Input() orgSettings: OrgDashboardSettings | null = null;
  /** Estilo por defecto del tablero (mes_dashboards_group.settings.style); el widget lo sobrescribe con parameters.style. */
  @Input() dashboardStyle: WidgetStyle | null = null;
  /** Rango de fechas global del tablero ('' / null = el del widget). */
  @Input() rangeOverride: string | null = null;
  /** Cambia → se vuelve a crear el widget (recarga periódica). */
  @Input() reloadKey = 0;

  @Output() remove = new EventEmitter<number>();
  @Output() duplicate = new EventEmitter<number>();
  @Output() edit = new EventEmitter<Record<string, any>>();

  @ViewChild('outlet', { read: ViewContainerRef, static: true }) outlet!: ViewContainerRef;

  state: 'loading' | 'ready' | 'unsupported' | 'error' = 'loading';
  ap: EffectiveAppearance = resolveAppearance(null, null);
  /** Fondo de widget propio y claro: el texto va oscuro aunque la app esté en modo oscuro. */
  onLight = false;
  ws: { classes: string[]; vars: Record<string, string> } = { classes: [], vars: {} };
  private ref: ComponentRef<any> | null = null;
  private def: WidgetDefinition | undefined;
  private subs: Subscription[] = [];
  private renderToken = 0;
  private renderedData: Record<string, any> | null = null;
  private initialized = false;

  /** Con datos en vivo y fuera de la vista previa: se puede pausar uno por uno. */
  get pausable(): boolean { return !this.preview && !!this.def && this.def.category !== 'contenido'; }

  togglePause(ev: Event) {
    ev.stopPropagation();
    this.live.set(!this.live.paused);
    if (!this.live.paused) this.render(); // al reanudar se vuelve a crear: trae lo que faltó
    this.cdr.markForCheck();
    this.queueAlign();
  }

  constructor(private cdr: ChangeDetectorRef, @Inject(WIDGET_LIVE) public live: WidgetLive,
    private el: ElementRef<HTMLElement>, private zone: NgZone) {
    addIcons({ alertCircleOutline, trashOutline, pause, play });
  }

  private alignObs: ResizeObserver | null = null;
  private alignTimers: any[] = [];
  private onEnter = () => this.alignPause();

  /** Pone la pausa a la altura exacta de los tres puntos y pegada a ellos (cada widget los trae en otro sitio). */
  private alignPause() {
    const host = this.el.nativeElement;
    const btn = host.querySelector<HTMLElement>('.wa > .wl-btn');
    const box = btn?.offsetParent as HTMLElement | null;
    if (!btn || !box) return;
    const dots = host.querySelector<HTMLElement>('ion-button[title="Opciones"]');
    const d = dots?.getBoundingClientRect();
    if (!d || !d.width) { btn.style.removeProperty('--wl-top'); btn.style.removeProperty('--wl-right'); return; }
    const b = box.getBoundingClientRect();
    const k = box.offsetWidth ? b.width / box.offsetWidth : 1; // por si el tablero está escalado
    const floating = dots!.classList.contains('shell-float-menu');
    // En el encabezado los puntos van centrados en un botón ancho: la pausa va a su izquierda con ~10 px de aire (2026-12-07).
    const edge = floating ? d.left - 10 * k : d.left + d.width / 2 - 20 * k;
    btn.style.setProperty('--wl-top', `${Math.round((d.top + d.height / 2 - b.top) / k - btn.offsetHeight / 2)}px`);
    btn.style.setProperty('--wl-right', `${Math.round((b.right - edge) / k)}px`);
  }

  /** El encabezado puede tardar en aparecer: se mide ahora y un poco después. */
  private queueAlign() {
    this.alignTimers.forEach(clearTimeout);
    this.alignTimers = [0, 300, 1500].map(ms => setTimeout(() => this.alignPause(), ms));
  }

  ngOnInit() {
    this.applyLook();
    this.initialized = true;
    this.render();
    this.zone.runOutsideAngular(() => {
      const host = this.el.nativeElement;
      host.parentElement?.addEventListener('pointerenter', this.onEnter);
      if (typeof ResizeObserver !== 'undefined') {
        this.alignObs = new ResizeObserver(() => this.alignPause());
        this.alignObs.observe(host);
      }
    });
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['widget'] || changes['orgSettings'] || changes['dashboardStyle']) this.applyLook();
    if (!this.initialized) return;
    if (changes['widget'] || changes['interceptEdit'] || changes['fill'] || (changes['reloadKey'] && !changes['reloadKey'].firstChange && !this.live.paused)) {
      this.render();
    } else if (changes['rangeOverride'] && withDashboardRange(this.widget, this.rangeOverride)['dateRange'] !== this.renderedData?.['dateRange']) {
      this.render(); // el rango cambia lo que se consulta: se recrea el widget
    } else if (changes['refreshData'] && this.ref && this.def?.acceptsRefresh) {
      this.ref.setInput('refreshData', this.refreshData);
    }
  }

  /** Apariencia (org/tablero/widget) + estilo personalizado; `radius` del estilo reemplaza a cardRadius. */
  private applyLook() {
    this.ap = resolveAppearance(this.widget, this.orgSettings);
    const style = mergeStyles(this.dashboardStyle, this.widget?.['style']);
    if (style['radius'] !== undefined) this.ap = { ...this.ap, cardRadius: Number(style['radius']) };
    this.ws = styleToCss(style);
    this.onLight = bgTone(this.ap.widgetBg) === 'light';
  }

  ngOnDestroy() {
    this.alignTimers.forEach(clearTimeout);
    this.alignObs?.disconnect();
    this.el.nativeElement.parentElement?.removeEventListener('pointerenter', this.onEnter);
    this.renderToken++;
    this.destroyWidget();
  }

  private async render() {
    const token = ++this.renderToken;
    this.destroyWidget();
    this.def = getWidgetDefinition(this.widget?.['widgetType']);
    if (!this.def) {
      this.state = 'unsupported';
      this.cdr.markForCheck();
      return;
    }
    this.state = 'loading';
    let component;
    try {
      component = await this.def.load();
    } catch (e) {
      console.error('[WidgetHost] Error cargando widget', this.widget?.['widgetType'], e);
      if (token === this.renderToken) { this.state = 'error'; this.cdr.markForCheck(); }
      return;
    }
    if (token !== this.renderToken) return; // llegó otro render mientras cargaba

    const ref = this.outlet.createComponent(component);
    this.renderedData = withDashboardRange(this.widget, this.rangeOverride);
    ref.setInput('data', this.renderedData);
    if (this.def.acceptsRefresh) ref.setInput('refreshData', this.refreshData);
    if (this.def.acceptsFill) ref.setInput('fillHeight', this.fill);
    if (!this.def.legacy) ref.setInput('preview', this.preview);
    const instance: any = ref.instance;
    if (instance.remove?.subscribe) this.subs.push(instance.remove.subscribe((id: number) => this.remove.emit(id)));
    if (instance.duplicate?.subscribe) this.subs.push(instance.duplicate.subscribe((id: number) => this.duplicate.emit(id)));
    if (this.interceptEdit && instance.edit?.subscribe) {
      this.subs.push(instance.edit.subscribe(() => this.edit.emit(this.widget)));
    }
    this.ref = ref;
    this.state = 'ready';
    this.cdr.markForCheck();
    this.queueAlign();
  }

  private destroyWidget() {
    this.subs.forEach(s => s.unsubscribe());
    this.subs = [];
    if (this.ref) {
      this.ref.destroy();
      this.ref = null;
    }
    this.outlet?.clear();
  }
}
