import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnChanges, Output, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonButton, IonIcon, IonInput, IonItem, IonLabel, IonNote, IonSelect, IonSelectOption, IonTextarea } from '@ionic/angular/standalone';
import { NgxColorsModule } from 'ngx-colors';
import { addIcons } from 'ionicons';
import { closeCircleOutline, codeSlashOutline, optionsOutline } from 'ionicons/icons';
import { STYLE_SPEC, StyleScope, WidgetStyle, parseCssText, sanitizeStyle, styleToCssText, styleWarnings } from '../widget-style';

interface Row { key: string; spec: (typeof STYLE_SPEC)[string]; }

/** Solo se muestran cuando su "padre" tiene valor (degradado y ángulo). */
const DEPENDS: Record<string, string> = { bg2: 'bg', bgAngle: 'bg2', pageBg2: 'pageBg', pageAngle: 'pageBg2', pagePattern: 'pageBg', pageAccent: 'pagePattern', pageAccent2: 'pagePattern' };
const ORDER = ['pageBg', 'pageBg2', 'pageAngle', 'pagePattern', 'pageAccent', 'pageAccent2', 'bg', 'bg2', 'bgAngle', 'textColor', 'mutedColor', 'headerBg', 'headerText',
  'borderColor', 'borderWidth', 'radius', 'shadow', 'font', 'titleSize', 'titleWeight', 'padding'];

/**
 * Editor de estilo personalizado (tablero o widget). Dos modos:
 *  - Campos: un control por propiedad permitida.
 *  - CSS: texto "propiedad: valor;" que se valida y convierte (lo no permitido se lista y se ignora).
 * Emite siempre un estilo ya validado.
 */
@Component({
  selector: 'app-style-editor',
  standalone: true,
  imports: [CommonModule, FormsModule, NgxColorsModule, IonButton, IonIcon, IonInput, IonItem, IonLabel, IonNote, IonSelect,
    IonSelectOption, IonTextarea],
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <div class="se-bar">
      <button type="button" class="se-tab" [class.active]="mode === 'fields'" (click)="mode = 'fields'">
        <ion-icon name="options-outline"></ion-icon> Campos</button>
      <button type="button" class="se-tab" [class.active]="mode === 'css'" (click)="openCss()">
        <ion-icon name="code-slash-outline"></ion-icon> CSS</button>
      <ion-button *ngIf="hasValues" fill="clear" size="small" color="medium" (click)="clearAll()">Quitar todo</ion-button>
    </div>

    <div *ngIf="mode === 'fields'" class="se-grid">
      <ng-container *ngFor="let r of rows; trackBy: trackByKey">
        <div class="se-row" *ngIf="visible(r.key)">
          <span class="se-label">{{ r.spec.label }}</span>
          <ng-container [ngSwitch]="r.spec.type">
            <ngx-colors *ngSwitchCase="'color'" ngx-colors-trigger acceptLabel="Aceptar" cancelLabel="Cancelar" format="hex"
              [ngModel]="style[r.key] || ''" (ngModelChange)="set(r.key, $event)"></ngx-colors>
            <ion-input *ngSwitchCase="'number'" type="number" class="se-num" [min]="$any(r.spec).min" [max]="$any(r.spec).max"
              [placeholder]="$any(r.spec).min + '–' + $any(r.spec).max" [ngModel]="style[r.key]" [debounce]="400"
              (ionInput)="set(r.key, $event.detail.value)"></ion-input>
            <ion-select *ngSwitchCase="'enum'" interface="popover" placeholder="—" [ngModel]="style[r.key]" (ngModelChange)="set(r.key, $event)">
              <ion-select-option *ngFor="let o of $any(r.spec).values" [value]="o.value">{{ o.label }}</ion-select-option>
            </ion-select>
          </ng-container>
          <button type="button" class="se-clear" *ngIf="style[r.key] !== undefined" (click)="set(r.key, '')" title="Quitar">
            <ion-icon name="close-circle-outline"></ion-icon></button>
        </div>
      </ng-container>
    </div>

    <div *ngIf="mode === 'css'" class="se-css">
      <ion-textarea [autoGrow]="true" [rows]="5" [(ngModel)]="cssText" [placeholder]="cssPlaceholder" spellcheck="false"></ion-textarea>
      <ion-button size="small" (click)="applyCss()">Aplicar</ion-button>
    </div>

    <ul class="se-msgs" *ngIf="errors.length || warnings.length">
      <li *ngFor="let e of errors" class="err">{{ e }}</li>
      <li *ngFor="let w of warnings" class="warn">{{ w }}</li>
    </ul>
  `,
  styles: [`
    :host { display: block; }
    .se-bar { display: flex; align-items: center; gap: 6px; margin: 4px 0 8px; }
    .se-tab { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--ion-color-medium);
      background: transparent; color: var(--ion-text-color); font-size: 13px; cursor: pointer; }
    .se-tab.active { background: var(--ion-color-primary); border-color: var(--ion-color-primary); color: #fff; }
    .se-bar ion-button { margin-left: auto; }
    .se-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 2px 16px; }
    .se-row { display: flex; align-items: center; gap: 8px; min-height: 42px; border-bottom: 1px solid rgba(var(--ion-text-color-rgb, 0, 0, 0), .1); }
    .se-label { flex: 1; font-size: 14px; }
    .se-num { max-width: 90px; text-align: right; }
    .se-row ion-select { max-width: 140px; }
    .se-clear { border: 0; background: none; color: var(--ion-color-medium); cursor: pointer; padding: 0; font-size: 18px; display: flex; }
    .se-css { display: flex; flex-direction: column; gap: 6px; align-items: flex-start; }
    .se-css ion-textarea { width: 100%; font-family: ui-monospace, Consolas, monospace; font-size: 13px;
      border: 1px solid rgba(var(--ion-text-color-rgb, 0, 0, 0), .18); border-radius: 8px; --padding-start: 10px; }
    .se-msgs { margin: 8px 0 0; padding-left: 18px; font-size: 13px; }
    .se-msgs .err { color: var(--ion-color-danger); }
    .se-msgs .warn { color: var(--ion-color-warning-shade, #c58a00); }
  `],
})
export class StyleEditorComponent implements OnChanges {
  /** Estilo actual (no se llama `style`: en Angular `[style]` es el enlace de estilos del elemento). */
  @Input() value: WidgetStyle = {};
  style: WidgetStyle = {};
  @Input() scope: StyleScope = 'widget';
  @Output() styleChange = new EventEmitter<WidgetStyle>();

  constructor() { addIcons({ closeCircleOutline, codeSlashOutline, optionsOutline }); }

  mode: 'fields' | 'css' = 'fields';
  rows: Row[] = [];
  cssText = '';
  errors: string[] = [];
  warnings: string[] = [];
  readonly cssPlaceholder = 'background: #0b1035;\ncolor: #ffffff;\nborder-radius: 8px;';

  get hasValues() { return Object.keys(this.style || {}).length > 0; }

  ngOnChanges() {
    this.rows = ORDER.filter(k => STYLE_SPEC[k] && (STYLE_SPEC[k].scope !== 'dashboard' || this.scope === 'dashboard'))
      .map(key => ({ key, spec: STYLE_SPEC[key] }));
    this.style = sanitizeStyle(this.value || {}, this.scope).style;
    this.warnings = styleWarnings(this.style);
  }

  visible(key: string) { const parent = DEPENDS[key]; return !parent || this.style[parent] !== undefined; }

  set(key: string, value: any) {
    const next: WidgetStyle = { ...this.style };
    if (value === '' || value === null || value === undefined) {
      delete next[key];
      // sin color base no tiene sentido el degradado
      for (const [child, parent] of Object.entries(DEPENDS)) if (next[parent] === undefined) delete next[child];
    } else next[key] = value;
    const { style, errors } = sanitizeStyle(next, this.scope);
    this.errors = errors;
    this.emit(style);
  }

  openCss() {
    this.mode = 'css';
    this.cssText = styleToCssText(this.style);
  }

  applyCss() {
    const { style, errors } = parseCssText(this.cssText, this.scope);
    this.errors = errors;
    this.emit(style);
    this.cssText = styleToCssText(style);
  }

  clearAll() {
    this.errors = [];
    this.cssText = '';
    this.emit({});
  }

  private emit(style: WidgetStyle) {
    this.style = style;
    this.warnings = styleWarnings(style);
    this.styleChange.emit(style);
  }

  trackByKey(_: number, r: Row) { return r.key; }
}
