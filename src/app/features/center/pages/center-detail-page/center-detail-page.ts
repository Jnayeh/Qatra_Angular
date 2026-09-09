import { ChangeDetectionStrategy, Component, computed, ElementRef, effect, inject, input, OnDestroy, OnInit, viewChild } from '@angular/core';
import { Button } from 'primeng/button';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import maplibregl from 'maplibre-gl';
import { AuthStore } from '@/app/core/auth/auth.store';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { CenterStore } from '@/app/features/center/center.store';
import type { FacilityType } from '@/app/shared/models/center.model';
import { initMapLibre } from '@/app/shared/utils/map-init';

@Component({
  selector: 'app-center-detail-page',
  standalone: true,
  imports: [Button, RouterLink, LoadingSpinnerComponent],
  templateUrl: './center-detail-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CenterDetailPageComponent implements OnInit, OnDestroy {
  protected readonly store = inject(CenterStore);
  protected readonly authStore = inject(AuthStore);
  readonly showBookButton = input(true);
  readonly showActions = input(true);
  readonly centerId = input<number | null>(null);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly mapEl = viewChild<ElementRef<HTMLDivElement>>('mapDetail');
  private map: maplibregl.Map | null = null;
  private marker: maplibregl.Marker | null = null;

  protected readonly isAdmin = () => this.router.url.startsWith('/center-management') || this.router.url.startsWith('/admin');
  protected readonly centerPrefix = () => this.isAdmin() ? '/donor/centers' : '/center-management/dashboard';
  protected readonly isPage = computed(() => this.showBookButton() && this.showActions() && this.centerId() === null);

  protected readonly days = [
    { key: 'monday', label: 'Monday' },
    { key: 'tuesday', label: 'Tuesday' },
    { key: 'wednesday', label: 'Wednesday' },
    { key: 'thursday', label: 'Thursday' },
    { key: 'friday', label: 'Friday' },
    { key: 'saturday', label: 'Saturday' },
    { key: 'sunday', label: 'Sunday' },
  ] as const;

  protected readonly facilityTypeOptions: { value: FacilityType; label: string }[] = [
    { value: 'HOSPITAL', label: 'Hospital' },
    { value: 'BLOOD_BANK', label: 'Blood Bank' },
    { value: 'MOBILE_UNIT', label: 'Mobile Unit' },
    { value: 'COMMUNITY_CENTER', label: 'Community Center' },
    { value: 'CLINIC', label: 'Clinic' },
  ];

  protected facilityTypeLabel(type: FacilityType): string {
    return this.facilityTypeOptions.find((o) => o.value === type)?.label ?? type;
  }

  constructor() {
    effect(() => {
      const c = this.store.selectedCenter();
      const el = this.mapEl()?.nativeElement;
      if (c && el) {
        if (!this.map) {
          this.initMap(c, el);
        } else {
          this.map.resize();
        }
      }
    });
  }

  ngOnInit(): void {
    const id = this.centerId() ?? Number(this.route.snapshot.params['id']);
    if (id) {
      this.store.loadCenter(id);
    }
  }

  ngOnDestroy(): void {
    this.map?.remove();
    this.map = null;
  }

  private initMap(c: { longitude: number; latitude: number; name: string }, el: HTMLDivElement): void {
    initMapLibre();
    this.map = new maplibregl.Map({
      container: el,
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center: [c.longitude, c.latitude],
      zoom: 14,
    });
    this.map.on('load', () => {
      this.map?.resize();
      const markerEl = document.createElement('div');
      markerEl.className = 'w-8 h-8 rounded-full flex items-center justify-center text-white text-sm shadow-lg border-2 border-white';
      markerEl.innerHTML = `
<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M24 6a12 12 0 0 0-12 12c0 8 12 24 12 24s12-16 12-24A12 12 0 0 0 24 6Z" fill="#C0182A"></path>
  <path d="M24 13c0 0-4 4.5-4 7a4 4 0 0 0 8 0C28 17.5 24 13 24 13Z" fill="white"></path>
</svg>`;
      this.marker = new maplibregl.Marker({ element: markerEl, anchor: 'bottom' })
        .setLngLat([c.longitude, c.latitude])
        .setPopup(new maplibregl.Popup({ offset: 15 }).setHTML(`<div dir="auto"><b>${c.name}</b></div>`))
        .addTo(this.map!);
      this.marker.togglePopup();
    });
  }
}
