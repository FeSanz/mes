import { Directive, ElementRef, Input, HostListener, OnDestroy } from '@angular/core';

/**
 * Tooltip propio: `appCustomTooltip="Texto"`.
 * Se quita al salir, al hacer clic o arrastrar, al desplazar la página y cuando el elemento se destruye
 * (antes se quedaba pegado si el elemento desaparecía con el puntero encima).
 */
@Directive({
  selector: '[appCustomTooltip]',
  standalone: true
})
export class CustomTooltipDirective implements OnDestroy {
  @Input('appCustomTooltip') tooltipContent = '';
  private tip: HTMLElement | null = null;
  private readonly onScroll = () => this.hide();

  constructor(private el: ElementRef<HTMLElement>) { }

  @HostListener('mouseenter') onMouseEnter() {
    this.hide();
    const text = String(this.tooltipContent ?? '').trim();
    if (!text) return;
    const tip = document.createElement('div');
    tip.className = 'my-custom-tooltip';
    tip.textContent = text;
    document.body.appendChild(tip);
    this.tip = tip;

    const r = this.el.nativeElement.getBoundingClientRect();
    const h = tip.offsetHeight || 32;
    const half = (tip.offsetWidth || 0) / 2;
    // Arriba del elemento; si no cabe, abajo. Sin salirse por los lados.
    const top = r.top - h - 8 >= 4 ? r.top - h - 8 : r.bottom + 8;
    const left = Math.min(Math.max(r.left + r.width / 2, half + 6), window.innerWidth - half - 6);
    tip.style.top = `${top}px`;
    tip.style.left = `${left}px`;
    window.addEventListener('scroll', this.onScroll, true);
  }

  @HostListener('mouseleave')
  @HostListener('mousedown')
  @HostListener('touchstart')
  @HostListener('blur')
  hide() {
    if (!this.tip) return;
    this.tip.remove();
    this.tip = null;
    window.removeEventListener('scroll', this.onScroll, true);
  }

  ngOnDestroy() { this.hide(); }
}
