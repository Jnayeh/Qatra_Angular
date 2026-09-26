import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import type { DonorProfile } from '@/app/shared/models/donor.model';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { DonorStore } from '@/app/features/donor/donor.store';
import { LocationPickerComponent } from '@/app/shared/components/location-picker/location-picker';

@Component({
  selector: 'app-location-page',
  standalone: true,
  imports: [ReactiveFormsModule, Button, RouterLink, LoadingSpinnerComponent, LocationPickerComponent],
  templateUrl: './location-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LocationPageComponent {
  protected readonly donorStore = inject(DonorStore);
  private readonly router = inject(Router);

  protected readonly form = new FormGroup({
    latitude: new FormControl<number | null>(null),
    longitude: new FormControl<number | null>(null),
    city: new FormControl(''),
    country: new FormControl(''),
  });

  private locationApplied = false;

  private readonly applyLocationFromProfile = effect(() => {
    const profile = this.donorStore.profile();
    if (!profile) {
      if (!this.donorStore.isLoading() && !this.donorStore.loadedOnce()) {
        this.donorStore.loadProfile();
      }
      return;
    }
    this.applyLocation(profile);
  });

  private applyLocation(profile: DonorProfile): void {
    if (this.locationApplied) return;
    if (profile.latitude != null) this.form.get('latitude')!.setValue(profile.latitude);
    if (profile.longitude != null) this.form.get('longitude')!.setValue(profile.longitude);
    if (profile.city) this.form.get('city')!.setValue(profile.city);
    if (profile.country) this.form.get('country')!.setValue(profile.country);
    this.locationApplied = true;
  }

  protected saveLocation(): void {
    const lat = this.form.value.latitude!;
    const lng = this.form.value.longitude!;
    if (lat == null || lng == null) return;

    this.donorStore.updateLocation({
      latitude: lat,
      longitude: lng,
      city: this.form.value.city ?? undefined,
      country: this.form.value.country ?? "Tunisia",
    }).subscribe({
      next: () => this.router.navigate(['/donor/home']),
    });
  }
}
