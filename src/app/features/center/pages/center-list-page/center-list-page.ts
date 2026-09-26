import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, OnDestroy, OnInit, afterNextRender, signal, viewChild } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Slider } from 'primeng/slider';
import { Tooltip } from 'primeng/tooltip';
import { Router, RouterLink } from '@angular/router';
import maplibregl from 'maplibre-gl';
import { EmptyStateComponent } from '@/app/shared/components/empty-state/empty-state';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { StatusBadgeComponent } from '@/app/shared/components/status-badge/status-badge';
import { PaginatorComponent } from '@/app/shared/components/paginator/paginator';
import type { CenterSummary } from '@/app/shared/models/center.model';
import { CenterService } from '@/app/features/center/center.service';
import { GeolocationService } from '@/app/features/donor/geolocation.service';
import { initMapLibre } from '@/app/shared/utils/map-init';
import { isCenterOpenNow } from '@/app/shared/utils/open-hours';

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function circleGeometry(lng: number, lat: number, radiusKm: number, segments = 64) {
  const points: [number, number][] = [];
  const dLat = (radiusKm / 6371) * (180 / Math.PI);
  const dLng = (radiusKm / (6371 * Math.cos((lat * Math.PI) / 180))) * (180 / Math.PI);
  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * 2 * Math.PI;
    points.push([lng + dLng * Math.cos(angle), lat + dLat * Math.sin(angle)]);
  }
  points.push(points[0]);
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [points] } };
}

const EMPTY_FEATURE = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [] } };

@Component({
  selector: 'app-center-list-page',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    Button,
    InputText,
    Slider,
    Tooltip,
    RouterLink,
    LoadingSpinnerComponent,
    EmptyStateComponent,
    StatusBadgeComponent,
    PaginatorComponent,
  ],
  templateUrl: './center-list-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CenterListPageComponent implements OnInit, OnDestroy {
  private readonly centerService = inject(CenterService);
  private readonly geolocationService = inject(GeolocationService);
  private readonly router = inject(Router);

  protected readonly isDonor = () => this.router.url.startsWith('/donor');
  protected readonly centerPrefix = () => this.isDonor() ? '/donor/centers' : '/center-management/dashboard';

  protected readonly viewMode = signal<'map' | 'list'>('list');
  protected readonly isLoading = signal(false);
  protected readonly isLocating = signal(false);
  protected readonly mapEl = viewChild<ElementRef<HTMLDivElement>>('mapContainer');
  private map: maplibregl.Map | null = null;
  private markers: maplibregl.Marker[] = [];
  private userMarker: maplibregl.Marker | null = null;
  private radiusSource: maplibregl.GeoJSONSource | null = null;

  protected readonly mapCenters = signal<CenterSummary[]>([]);
  protected readonly userCoords = signal<{ lat: number; lng: number } | null>(null);
  protected readonly distanceKm = signal(50);
  protected readonly cityFilter = new FormControl('');
  protected readonly cityQuery = signal('');

  protected readonly locationResolved = computed(() => this.geolocationService.permissionResolved());
  protected readonly locationReady = computed(() => {
    const resolved = this.locationResolved();
    const status = this.geolocationService.permissionStatus();
    const coords = this.userCoords();
    return resolved && (coords !== null || status !== 'granted');
  });

  protected readonly listPage = signal(0);
  protected readonly pageSize = 12;

  protected readonly filteredCenters = computed(() => {
    const user = this.userCoords();
    const matching = this.mapCenters().filter((c) => this.matchesFilters(c));
    if (!user) return matching;
    return [...matching].sort(
      (a, b) => haversineKm(user.lat, user.lng, a.latitude!, a.longitude!) - haversineKm(user.lat, user.lng, b.latitude!, b.longitude!),
    );
  });

  protected readonly listCenters = computed(() => {
    const start = this.listPage() * this.pageSize;
    return this.filteredCenters().slice(start, start + this.pageSize);
  });
  protected readonly listTotalElements = computed(() => this.filteredCenters().length);
  protected readonly listTotalPages = computed(() => Math.max(1, Math.ceil(this.filteredCenters().length / this.pageSize)));

  ngOnInit(): void {
    this.loadCenters();
  }

  constructor() {
    afterNextRender(() => this.initMap());
  }

  private readonly syncMapOverlays = effect(() => {
    this.distanceKm();
    this.userCoords();
    this.mapCenters();
    if (!this.map) return;
    this.drawRadiusCircle();
    this.drawUserMarker();
    this.addMarkers();
  });

  private readonly watchLocationAuthorization = effect(() => {
    const status = this.geolocationService.permissionStatus();
    const pos = this.geolocationService.lastPosition();
    const current = this.userCoords();
    if (status === 'granted' && pos) {
      if (current?.lat !== pos.latitude || current?.lng !== pos.longitude) {
        this.userCoords.set({ lat: pos.latitude, lng: pos.longitude });
        this.listPage.set(0);
      }
    } else if (current) {
      this.userCoords.set(null);
    }
  });

  private readonly handleMapView = effect(() => {
    const mode = this.viewMode();
    const coords = this.userCoords();
    if (mode !== 'map' || !this.map) return;
    setTimeout(() => {
      this.map?.resize();
      this.fitToRadius();
      this.addMarkers();
    });
  });

  private readonly clampPage = effect(() => {
    const total = this.listTotalPages();
    if (this.listPage() > 0 && this.listPage() >= total) {
      this.listPage.set(0);
    }
  });

  ngOnDestroy(): void {
    this.map?.remove();
  }

  private initMap(): void {
    if (this.map) return;
    initMapLibre();
    const el = this.mapEl()?.nativeElement;
    if (!el) return;
    this.map = new maplibregl.Map({
      container: el,
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center: [10.1815, 36.8065],
      zoom: 6,
    });
    this.map.on('moveend', () => this.addMarkers());
    this.addRadiusLayers();
    this.drawUserMarker();
    this.drawRadiusCircle();
    this.addMarkers();
  }

  private addRadiusLayers(): void {
    if (!this.map || this.radiusSource) return;
    this.map.addSource('user-radius', { type: 'geojson', data: EMPTY_FEATURE as never });
    this.map.addLayer({
      id: 'user-radius-fill',
      type: 'fill',
      source: 'user-radius',
      paint: { 'fill-color': '#86efac', 'fill-opacity': 0.2 },
    });
    this.map.addLayer({
      id: 'user-radius-stroke',
      type: 'line',
      source: 'user-radius',
      paint: { 'line-color': '#22c55e', 'line-width': 2, 'line-opacity': 0.5, 'line-dasharray': [3, 2] },
    });
    this.radiusSource = this.map.getSource('user-radius') as maplibregl.GeoJSONSource;
  }

  private drawRadiusCircle(): void {
    if (!this.radiusSource) return;
    const coords = this.userCoords();
    if (!coords) {
      this.radiusSource.setData(EMPTY_FEATURE as never);
      return;
    }
    this.radiusSource.setData(circleGeometry(coords.lng, coords.lat, Math.max(this.distanceKm(), 1)) as never);
  }

  private drawUserMarker(): void {
    if (!this.map) return;
    const coords = this.userCoords();
    if (!coords) {
      this.userMarker?.remove();
      this.userMarker = null;
      return;
    }
    if (this.userMarker) return;
    const el = document.createElement('div');
    el.style.cssText =
      'width:18px;height:18px;border-radius:50%;background:#2563eb;border:3px solid #fff;box-shadow:0 0 0 4px rgba(37,99,235,0.35);cursor:pointer;';
    el.title = 'Your location';
    this.userMarker = new maplibregl.Marker({ element: el })
      .setLngLat([coords.lng, coords.lat])
      .addTo(this.map);
  }

  private matchesFilters(c: CenterSummary): boolean {
    if (c.latitude == null || c.longitude == null) return false;
    const user = this.userCoords();
    if (user && haversineKm(user.lat, user.lng, c.latitude, c.longitude) > this.distanceKm()) return false;
    const q = this.cityQuery().trim().toLowerCase();
    if (q && !(c.name.toLowerCase().includes(q) || (c.city?.toLowerCase().includes(q) ?? false) || (c.country?.toLowerCase().includes(q) ?? false))) return false;
    return true;
  }

  private addMarkers(): void {
    if (!this.map) return;
    this.markers.forEach((m) => m.remove());
    this.markers = [];

    const bounds = this.map.getBounds();

    for (const c of this.mapCenters()) {
      if (!this.matchesFilters(c)) continue;
      if (!bounds.contains([c.longitude!, c.latitude!])) continue;

      const el = document.createElement('div');
      el.style.cssText = 'width:32px;height:32px;cursor:pointer;display:flex;align-items:center;justify-content:center;';
      el.innerHTML = `<svg viewBox="0 0 24 24" width="32" height="32" fill="#cc0000"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>`;
      const popup = new maplibregl.Popup({ offset: 15, closeButton: false }).setHTML(
        `<div dir="auto"><b>${c.name}</b><br/><span style="color:#6b7280;font-size:12px">${c.city}</span>` +
        `<br/><span style="color:#6b7280;font-size:12px">${this.centerOpenState(c)}</span>` +
        `<a href="#" class="popup-detail-link" style="display:block;margin-top:4px;color:#cc0000;font-size:12px">View details</a></div>`,
      );
      popup.on('open', () => {
        popup.getElement().querySelector<HTMLAnchorElement>('.popup-detail-link')?.addEventListener('click', (e) => {
          e.preventDefault();
          this.router.navigate([this.centerPrefix(), c.id]);
        });
      });
      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([c.longitude, c.latitude])
        .setPopup(popup)
        .addTo(this.map);
      this.markers.push(marker);
    }
  }

  private loadCenters(): void {
    this.isLoading.set(true);
    this.centerService.getPublicCenters().subscribe({
      next: (res) => {
        this.mapCenters.set(res.data);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  protected async requestLocation(): Promise<void> {
    if (this.isLocating()) return;
    this.isLocating.set(true);
    const granted = await this.geolocationService.requestPermission();
    this.isLocating.set(false);
    const pos = this.geolocationService.lastPosition();
    if (granted && pos) {
      this.userCoords.set({ lat: pos.latitude, lng: pos.longitude });
      this.listPage.set(0);
    }
  }

  protected onDistanceChange(value: number): void {
    this.distanceKm.set(value);
    this.listPage.set(0);
  }

  protected onDistanceReleased(): void {
    if (this.viewMode() === 'map') this.fitToRadius();
  }

  protected onCitySearch(): void {
    this.cityQuery.set(this.cityFilter.value?.trim() ?? '');
    this.listPage.set(0);
  }

  private fitToRadius(): void {
    if (!this.map) return;
    const coords = this.userCoords();
    if (!coords) return;
    const radius = Math.max(this.distanceKm(), 1);
    const dLat = (radius / 6371) * (180 / Math.PI);
    const dLng = (radius / (6371 * Math.cos((coords.lat * Math.PI) / 180))) * (180 / Math.PI);
    this.map.fitBounds(
      [
        [coords.lng - dLng, coords.lat - dLat],
        [coords.lng + dLng, coords.lat + dLat],
      ],
      { padding: 50, maxZoom: 13, duration: 600 },
    );
  }

  protected switchToList(): void {
    this.viewMode.set('list');
  }

  protected switchToMap(): void {
    this.viewMode.set('map');
  }

  protected centerOpenState(center: CenterSummary): 'OPEN' | 'CLOSED' {
    return isCenterOpenNow(center) ? 'OPEN' : 'CLOSED';
  }

  protected centerDistance(center: CenterSummary): number | null {
    const user = this.userCoords();
    if (!user || center.latitude == null || center.longitude == null) return null;
    return haversineKm(user.lat, user.lng, center.latitude, center.longitude);
  }

  protected formatDistance(km: number | null): string {
    if (km == null) return '';
    return km < 1 ? `${(km * 1000).toFixed(0)} m` : `${km.toFixed(1)} km`;
  }
}
