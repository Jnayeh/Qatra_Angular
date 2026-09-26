import { ChangeDetectionStrategy, Component, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmptyStateComponent } from '@/app/shared/components/empty-state/empty-state';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { StatusBadgeComponent } from '@/app/shared/components/status-badge/status-badge';
import { EmergencyStore } from '@/app/features/emergency/emergency.store';
import { formatBloodType } from '@/app/shared/utils/blood-type-utils';

@Component({
  selector: 'app-emergency-list-page',
  standalone: true,
  imports: [RouterLink, LoadingSpinnerComponent, EmptyStateComponent, StatusBadgeComponent],
  templateUrl: './emergency-list-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmergencyListPageComponent implements OnInit {
  protected readonly store = inject(EmergencyStore);
  protected readonly emergencyPrefix = '/donor/emergencies';
  protected readonly formatBloodType = formatBloodType;

  ngOnInit(): void {
    this.store.loadMyEmergencies();
  }
}
