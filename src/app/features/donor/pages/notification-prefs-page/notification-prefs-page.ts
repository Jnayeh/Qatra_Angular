import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { InputNumber } from 'primeng/inputnumber';
import { Select } from 'primeng/select';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import type { DonorProfile } from '@/app/shared/models/donor.model';
import { DonorService } from '@/app/features/donor/donor.service';
import { DonorStore } from '@/app/features/donor/donor.store';

@Component({
  selector: 'app-notification-prefs-page',
  standalone: true,
  imports: [ReactiveFormsModule, Button, InputNumber, Select, ToggleSwitch, RouterLink, LoadingSpinnerComponent],
  templateUrl: './notification-prefs-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationPrefsPageComponent {
  private readonly donorService = inject(DonorService);
  protected readonly donorStore = inject(DonorStore);
  private readonly router = inject(Router);

  protected readonly frequencyOptions = [
    { label: 'Immediate', value: 'IMMEDIATE' },
    { label: 'Daily Digest', value: 'DAILY_DIGEST' },
    { label: 'Emergency Only', value: 'EMERGENCY_ONLY' },
    { label: 'Disabled', value: 'DISABLED' },
  ];

  protected readonly form = new FormGroup({
    frequency: new FormControl('IMMEDIATE', { nonNullable: true, validators: [Validators.required] }),
    enableQuietHours: new FormControl(false, { nonNullable: true }),
    quietStart: new FormControl('22:00'),
    quietEnd: new FormControl('07:00'),
    allowEmergencyNotifications: new FormControl(true, { nonNullable: true }),
    maxNotificationDistanceKm: new FormControl(25, { nonNullable: true, validators: [Validators.min(0), Validators.max(1000)] }),
  });

  ngOnInit(): void {
    const profile = this.donorStore.profile();
    if (profile) {
      this.applyPrefs(profile);
    } else if (!this.donorStore.isLoading() && !this.donorStore.loadedOnce()) {
      this.donorStore.loadProfile();
    }
  }

  private prefsApplied = false;

  private readonly applyPrefsFromProfile = effect(() => {
    const profile = this.donorStore.profile();
    if (profile && !this.prefsApplied) {
      this.applyPrefs(profile);
    }
  });

  private applyPrefs(profile: DonorProfile): void {
    const prefs = profile.notificationPreferences;
    if (prefs) {
      this.form.patchValue({
        frequency: prefs.frequency,
        enableQuietHours: prefs.quietHours !== null,
        quietStart: prefs.quietHours?.start ?? '22:00',
        quietEnd: prefs.quietHours?.end ?? '07:00',
        allowEmergencyNotifications: prefs.allowEmergencyNotifications,
        maxNotificationDistanceKm: prefs.maxNotificationDistanceKm,
      });
    }
    this.prefsApplied = true;
  }

  protected onSubmit(): void {
    if (this.form.invalid) return;

    const v = this.form.value;
    const quietStart = v.quietStart?.length === 5 ? `${v.quietStart}:00` : v.quietStart;
    const quietEnd = v.quietEnd?.length === 5 ? `${v.quietEnd}:00` : v.quietEnd;

    this.donorService.updateNotificationPrefs({
      frequency: v.frequency as any,
      quietHours: v.enableQuietHours ? { start: quietStart!, end: quietEnd! } : null,
      allowEmergencyNotifications: v.allowEmergencyNotifications ?? true,
      maxNotificationDistanceKm: v.maxNotificationDistanceKm ?? 25,
    }).subscribe({
      next: () => this.router.navigate(['/donor/home']),
    });
  }
}
