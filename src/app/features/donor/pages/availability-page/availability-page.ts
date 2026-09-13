import { ChangeDetectionStrategy, Component, computed, inject, OnInit } from '@angular/core';
import type { AvailabilityStatus } from '@/app/shared/models/donor.model';
import { DonorStore } from '@/app/features/donor/donor.store';

interface AvailabilityOption {
  value: AvailabilityStatus;
  label: string;
  icon: string;
  description: string;
}

@Component({
  selector: 'app-availability-page',
  standalone: true,
  imports: [],
  templateUrl: './availability-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvailabilityPageComponent implements OnInit {
  protected readonly store = inject(DonorStore);

  protected readonly availabilityOptions: AvailabilityOption[] = [
    { value: 'AVAILABLE', label: 'Available', icon: 'pi-check-circle', description: 'Ready to donate — you may receive emergency alerts' },
    { value: 'TEMPORARILY_UNAVAILABLE', label: 'Temporarily Unavailable', icon: 'pi-pause-circle', description: 'Not available right now — no emergency alerts' },
    { value: 'VACATION_MODE', label: 'Vacation Mode', icon: 'pi-sun', description: 'On vacation — no emergency alerts' },
  ];

  protected readonly currentStatus = computed<AvailabilityStatus>(() => this.store.profile()?.availability ?? 'AVAILABLE');

  protected readonly statusLabel = computed(() => {
    const labels: Record<AvailabilityStatus, string> = {
      AVAILABLE: 'Available',
      TEMPORARILY_UNAVAILABLE: 'Temporarily Unavailable',
      VACATION_MODE: 'Vacation Mode',
      PERMANENTLY_RESTRICTED: 'Permanently Restricted',
    };
    return labels[this.currentStatus()] ?? this.currentStatus();
  });

  protected readonly statusIcon = computed(() => {
    switch (this.currentStatus()) {
      case 'AVAILABLE': return 'pi-check-circle';
      case 'TEMPORARILY_UNAVAILABLE': return 'pi-pause-circle';
      case 'VACATION_MODE': return 'pi-sun';
      case 'PERMANENTLY_RESTRICTED': return 'pi-ban';
      default: return 'pi-question-circle';
    }
  });

  ngOnInit(): void {
    if (!this.store.profile()) {
      this.store.loadProfile();
    }
  }

  protected setStatus(status: AvailabilityStatus): void {
    if (status === this.currentStatus()) return;
    this.store.updateAvailability(status).subscribe();
  }
}
