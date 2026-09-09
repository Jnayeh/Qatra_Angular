import { effect, inject, Injectable, signal } from '@angular/core';
import { AuthStore } from '@/app/core/auth/auth.store';
import { DonorService } from '@/app/features/donor/donor.service';

interface LastPosition {
  latitude: number;
  longitude: number;
  timestamp: string;
}

@Injectable({ providedIn: 'root' })
export class GeolocationService {
  private readonly donorService = inject(DonorService);
  private readonly authStore = inject(AuthStore);

  private trackingInterval: ReturnType<typeof setInterval> | null = null;
  private readonly TRACKING_INTERVAL_MS = 300_000;
  private readonly MIN_DISTANCE_METERS = 100;
  private readonly STORAGE_KEY = 'qatra_location_tracking';
  private readonly positionOptions: PositionOptions = {
    enableHighAccuracy: true,
    maximumAge: 300_000,
    timeout: 30_000,
  };

  readonly isTracking = signal(false);
  readonly lastPosition = signal<LastPosition | null>(null);
  readonly permissionStatus = signal<'granted' | 'denied' | 'prompt' | 'unavailable'>('prompt');

  constructor() {
    if (!('geolocation' in navigator)) {
      this.permissionStatus.set('unavailable');
    }

    effect(() => {
      const shouldTrack =
        this.authStore.isAuthenticated() &&
        this.authStore.isDonor() &&
        this.getTrackingPref();

      if (shouldTrack) {
        this.startTracking();
      } else {
        this.stopTracking();
      }
    });
  }

  private getTrackingPref(): boolean {
    return localStorage.getItem(this.STORAGE_KEY) === 'true';
  }

  setTrackingPref(enabled: boolean): void {
    localStorage.setItem(this.STORAGE_KEY, String(enabled));
    if (enabled) {
      this.startTracking();
    } else {
      this.stopTracking();
    }
  }

  startTracking(): void {
    if (this.isTracking()) return;
    if (!('geolocation' in navigator)) {
      this.permissionStatus.set('unavailable');
      return;
    }

    this.isTracking.set(true);
    this.fetchAndUpdatePosition();
    this.trackingInterval = setInterval(
      () => this.fetchAndUpdatePosition(),
      this.TRACKING_INTERVAL_MS,
    );
  }

  stopTracking(): void {
    this.isTracking.set(false);
    if (this.trackingInterval !== null) {
      clearInterval(this.trackingInterval);
      this.trackingInterval = null;
    }
  }

  getCurrentPosition(): Promise<GeolocationPosition> {
    return new Promise<GeolocationPosition>((resolve, reject) => {
      if (!('geolocation' in navigator)) {
        reject(new Error('Geolocation is not available'));
        return;
      }
      navigator.geolocation.getCurrentPosition(resolve, reject, this.positionOptions);
    });
  }

  async requestPermission(): Promise<boolean> {
    if (!('geolocation' in navigator)) {
      this.permissionStatus.set('unavailable');
      return false;
    }

    if ('permissions' in navigator) {
      try {
        const result = await navigator.permissions.query({
          name: 'geolocation',
        });
        this.permissionStatus.set(result.state as 'granted' | 'denied' | 'prompt');
        if (result.state === 'granted') return true;
        if (result.state === 'denied') return false;
      } catch {

        console.error("Geolocation is not supported")
      }
    }

    try {
      const position = await this.getCurrentPosition();
      this.permissionStatus.set('granted');
      this.lastPosition.set({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        timestamp: Temporal.Instant.fromEpochMilliseconds(position.timestamp).toString(),
      });
      return true;
    } catch {
      this.permissionStatus.set('denied');
      return false;
    }
  }

  private fetchAndUpdatePosition(): void {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const prev = this.lastPosition();
        if (prev && this.haversine(prev.latitude, prev.longitude, latitude, longitude) < this.MIN_DISTANCE_METERS) {
          return;
        }
        this.lastPosition.set({
          latitude,
          longitude,
          timestamp: Temporal.Instant.fromEpochMilliseconds(position.timestamp).toString(),
        });
        this.permissionStatus.set('granted');
        this.donorService.updateLocation({ latitude, longitude }).subscribe();
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          this.permissionStatus.set('denied');
        }
      },
      this.positionOptions,
    );
  }

  private haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
}
