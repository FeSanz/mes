import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, EventEmitter, HostListener, Input, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { checkmarkOutline, chevronDownOutline, searchOutline } from 'ionicons/icons';

/** Opción del selector. `sub` es un texto chico a la derecha (ID, conteo...). */
export interface PickOption { value: any; label: string; sub?: string; }

/**
 * Selector con el estilo de la app (2026-12-12): botón redondeado con flecha y lista
 * desplegable con búsqueda cuando hay muchas opciones. Sustituye al <select> nativo,
 * que en Windows se ve sin estilo. Teclado: Enter/Espacio abre, flechas mueven, Esc cierra.
 */
@Component({
  selector: 'app-pick-select',
  standalone: true,
  imports: [CommonModule, FormsModule, IonIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="ps-btn" [class.open]="open" (click)="toggle()" (keydown)="onKey($event)"
      [attr.aria-label]="ariaLabel" aria-haspopup="listbox" [attr.aria-expanded]="open" [disabled]="disabled">
      <ion-icon *ngIf="icon" [name]="icon" class="ps-lead"></ion-icon>
      <span class="ps-val">{{ current?.label || placeholder }}</span>
      <small class="ps-sub" *ngIf="current?.sub">{{ current?.sub }}</small>
      <ion-icon name="chevron-down-outline" class="ps-chev"></ion-icon>
    </button>
    <div class="ps-panel" *ngIf="open" role="listbox" [attr.aria-label]="ariaLabel" [class.up]="up">
      <label class="ps-search" *ngIf="options.length > searchFrom">
        <ion-icon name="search-outline"></ion-icon>
        <input #q type="search" [(ngModel)]="query" (ngModelChange)="active = 0" (keydown)="onKey($event)" placeholder="Buscar" aria-label="Buscar opción">
      </label>
      <div class="ps-list">
        <button type="button" role="option" *ngFor="let o of filtered; let i = index; trackBy: trackOpt" class="ps-opt"
          [class.sel]="o.value === value" [class.act]="i === active" [attr.aria-selected]="o.value === value"
          (click)="pick(o)" (mouseenter)="active = i">
          <span>{{ o.label }}</span><small *ngIf="o.sub">{{ o.sub }}</small>
          <ion-icon name="checkmark-outline" *ngIf="o.value === value"></ion-icon>
        </button>
        <p class="ps-none" *ngIf="!filtered.length">Sin resultados</p>
      </div>
    </div>
  `,
  styles: [`
    /* Fondos sólidos: en oscuro --ion-card-background es transparente (2026-12-12) */
    :host { position: relative; display: inline-flex; min-width: 0; --ps-solid: #fff; }
    :host-context(body.dark) { --ps-solid: #33374a; }
    .ps-btn { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; height: var(--ps-h, 44px); padding: 0 12px 0 14px;
      border-radius: var(--ps-radius, 22px); border: 1px solid rgba(var(--ion-text-color-rgb, 128, 128, 128), .18);
      background: var(--ps-bg, var(--ps-solid)); color: var(--ion-text-color);
      font: inherit; font-size: .88rem; text-align: left; cursor: pointer; transition: border-color .15s, box-shadow .15s; }
    .ps-btn:hover:not(:disabled) { border-color: rgba(var(--ion-color-primary-rgb, 56, 128, 255), .55); }
    .ps-btn.open, .ps-btn:focus-visible { outline: 0; border-color: var(--ion-color-primary); box-shadow: 0 0 0 3px rgba(var(--ion-color-primary-rgb, 56, 128, 255), .15); }
    .ps-btn:disabled { opacity: .55; cursor: default; }
    .ps-lead { font-size: 17px; color: var(--ion-color-medium); flex-shrink: 0; }
    .ps-val { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
    .ps-sub { flex-shrink: 0; font-size: .76rem; color: var(--ion-color-medium); }
    .ps-chev { font-size: 15px; color: var(--ion-color-medium); flex-shrink: 0; transition: transform .2s; }
    .open .ps-chev { transform: rotate(180deg); }

    .ps-panel { position: absolute; z-index: 1000; top: calc(100% + 6px); left: 0; min-width: 100%; width: max-content; max-width: min(420px, 92vw);
      padding: 6px; border-radius: 14px; background: var(--ps-panel, var(--ps-solid)); color: var(--ion-text-color);
      border: 1px solid rgba(var(--ion-text-color-rgb, 128, 128, 128), .12);
      box-shadow: 0 12px 32px rgba(15, 23, 42, .18), 0 2px 6px rgba(15, 23, 42, .08); animation: ps-in .12s ease-out; }
    .ps-panel.up { top: auto; bottom: calc(100% + 6px); }
    @keyframes ps-in { from { opacity: 0; transform: translateY(-4px); } }
    .ps-search { display: flex; align-items: center; gap: 6px; height: 36px; margin: 0 0 6px; padding: 0 10px; border-radius: 10px;
      background: rgba(var(--ion-text-color-rgb, 128, 128, 128), .07);
      ion-icon { font-size: 15px; color: var(--ion-color-medium); }
      input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; font-size: .86rem; } }
    .ps-list { max-height: 300px; overflow-y: auto; display: flex; flex-direction: column; gap: 1px; }
    .ps-opt { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 38px; padding: 6px 10px; border: 0; border-radius: 9px;
      background: transparent; color: inherit; font: inherit; font-size: .88rem; text-align: left; cursor: pointer;
      span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      small { flex-shrink: 0; font-size: .74rem; color: var(--ion-color-medium); }
      ion-icon { font-size: 16px; color: var(--ion-color-primary); flex-shrink: 0; } }
    .ps-opt.act { background: rgba(var(--ion-color-primary-rgb, 56, 128, 255), .08); }
    .ps-opt.sel { color: var(--ion-color-primary); font-weight: 700; }
    .ps-none { margin: 8px 10px; font-size: .84rem; color: var(--ion-color-medium); }
  `],
})
export class PickSelectComponent {
  @Input() options: PickOption[] = [];
  @Input() value: any = null;
  @Output() valueChange = new EventEmitter<any>();
  @Input() placeholder = 'Elegir';
  @Input() icon = '';
  @Input() ariaLabel = 'Elegir';
  @Input() disabled = false;
  /** Con más opciones que esto aparece la búsqueda. */
  @Input() searchFrom = 8;
  @ViewChild('q') q?: ElementRef<HTMLInputElement>;

  open = false;
  up = false;
  query = '';
  active = 0;

  constructor(private el: ElementRef<HTMLElement>, private cdr: ChangeDetectorRef) {
    addIcons({ checkmarkOutline, chevronDownOutline, searchOutline });
  }

  get current(): PickOption | undefined { return this.options.find(o => o.value === this.value); }
  get filtered(): PickOption[] {
    const t = this.query.trim().toLowerCase();
    return t ? this.options.filter(o => (o.label + ' ' + (o.sub || '')).toLowerCase().includes(t)) : this.options;
  }

  trackOpt = (_: number, o: PickOption) => o.value;

  toggle() { this.open ? this.close() : this.show(); }
  show() {
    if (this.disabled) return;
    // Abre hacia arriba si no cabe abajo
    const r = this.el.nativeElement.getBoundingClientRect();
    this.up = window.innerHeight - r.bottom < 340 && r.top > 340;
    this.open = true; this.query = '';
    this.active = Math.max(0, this.options.findIndex(o => o.value === this.value));
    this.cdr.markForCheck();
    setTimeout(() => this.q?.nativeElement.focus());
  }
  close() { this.open = false; this.cdr.markForCheck(); }
  pick(o: PickOption) {
    this.close();
    if (o.value !== this.value) { this.value = o.value; this.valueChange.emit(o.value); }
    (this.el.nativeElement.querySelector('.ps-btn') as HTMLElement)?.focus();
  }

  onKey(e: KeyboardEvent) {
    if (!this.open) {
      if (['Enter', ' ', 'ArrowDown'].includes(e.key)) { e.preventDefault(); this.show(); }
      return;
    }
    const n = this.filtered.length;
    if (e.key === 'Escape') { e.preventDefault(); this.close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); this.active = Math.min(n - 1, this.active + 1); this.scrollActive(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); this.active = Math.max(0, this.active - 1); this.scrollActive(); }
    else if (e.key === 'Enter') { e.preventDefault(); const o = this.filtered[this.active]; if (o) this.pick(o); }
    else if (e.key === 'Tab') this.close();
    this.cdr.markForCheck();
  }
  private scrollActive() {
    setTimeout(() => this.el.nativeElement.querySelectorAll('.ps-opt')[this.active]?.scrollIntoView({ block: 'nearest' }));
  }

  @HostListener('document:pointerdown', ['$event'])
  outside(e: Event) { if (this.open && !this.el.nativeElement.contains(e.target as Node)) this.close(); }
}
