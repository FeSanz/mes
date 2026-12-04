import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { copyOutline } from 'ionicons/icons';
import { DASHBOARD_THEMES, ThemePreview, themePreview } from './dashboard-themes';

/**
 * Estilo con el que nace un tablero nuevo (2026-12-04): el del tablero abierto ('current') o un tema.
 * Miniaturas con los colores del modo actual de la app.
 */
@Component({
  selector: 'app-dashboard-style-picker',
  standalone: true,
  imports: [CommonModule, IonIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dsp">
      <button type="button" class="dsp-card" *ngIf="currentAvailable" [class.active]="value === 'current'" (click)="valueChange.emit('current')">
        <span class="dsp-thumb dsp-current"><ion-icon name="copy-outline"></ion-icon></span>
        <small title="Copia el estilo del tablero abierto">Como este</small>
      </button>
      <button type="button" class="dsp-card" *ngFor="let t of themes" [class.active]="value === t.id" (click)="valueChange.emit(t.id)">
        <span class="dsp-thumb" [style.background]="t.p.page">
          <i *ngFor="let k of [0, 1]" [style.background]="t.p.card" [style.border]="t.p.border" [style.border-radius.px]="t.p.radius"
            [style.box-shadow]="t.p.shadow">
            <b *ngIf="t.p.headerBar" [style.background]="t.p.headerBar"></b>
            <em [style.background]="t.p.text"></em><em class="m" [style.background]="t.p.muted"></em>
          </i>
        </span>
        <small>{{ t.label }}</small>
      </button>
    </div>
  `,
  styles: [`
    .dsp { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 7px; }
    .dsp-card { display: flex; flex-direction: column; align-items: stretch; gap: 4px; padding: 5px; border-radius: 10px;
      border: 1.5px solid rgba(var(--ion-text-color-rgb, 0, 0, 0), .12); background: var(--ion-background-color, #fff);
      color: inherit; font: inherit; cursor: pointer; transition: border-color .15s, box-shadow .15s; }
    .dsp-card:hover { border-color: rgba(var(--ion-color-primary-rgb), .5); }
    .dsp-card.active { border-color: var(--ion-color-primary); box-shadow: 0 0 0 3px rgba(var(--ion-color-primary-rgb), .15); }
    .dsp-card small { font-size: 11.5px; font-weight: 600; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .dsp-thumb { display: flex; gap: 4px; height: 32px; padding: 4px; border-radius: 6px; box-sizing: border-box; }
    .dsp-thumb i { flex: 1; display: flex; flex-direction: column; gap: 3px; padding: 4px; overflow: hidden; box-sizing: border-box; }
    .dsp-thumb b { display: block; height: 4px; margin: -4px -4px 0; }
    .dsp-thumb em { display: block; height: 3px; width: 70%; border-radius: 2px; }
    .dsp-thumb em.m { width: 45%; opacity: .8; }
    .dsp-current { align-items: center; justify-content: center; font-size: 18px; color: var(--ion-color-primary);
      background: rgba(var(--ion-color-primary-rgb), .1); border: 1px dashed rgba(var(--ion-color-primary-rgb), .45); }
  `],
})
export class DashboardStylePickerComponent {
  /** 'current' = copiar el estilo del tablero abierto; si no, id de DASHBOARD_THEMES. */
  @Input() value = 'original';
  @Input() currentAvailable = false;
  @Output() valueChange = new EventEmitter<string>();

  themes: { id: string; label: string; p: ThemePreview }[] = [];

  constructor() {
    addIcons({ copyOutline });
    const dark = document.body.classList.contains('dark');
    this.themes = DASHBOARD_THEMES.map(t => ({ id: t.id, label: t.label, p: themePreview(t, dark) }));
  }
}
