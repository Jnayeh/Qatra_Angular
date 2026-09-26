import { ChangeDetectionStrategy, Component, inject, input, output, signal, OnInit } from '@angular/core';
import { forkJoin } from 'rxjs';
import { Dialog } from 'primeng/dialog';
import { EmergencyService } from '@/app/features/emergency/emergency.service';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { EmptyStateComponent } from '@/app/shared/components/empty-state/empty-state';
import { StatusBadgeComponent } from '@/app/shared/components/status-badge/status-badge';
import { formatDateTime } from '@/app/shared/utils/date-utils';
import { formatBloodType } from '@/app/shared/utils/blood-type-utils';
import type { EmergencyDetail, DonorResponseDTO } from '@/app/shared/models/emergency.model';

@Component({
  selector: 'app-emergency-details-dialog',
  standalone: true,
  imports: [Dialog, LoadingSpinnerComponent, EmptyStateComponent, StatusBadgeComponent],
  templateUrl: './emergency-details-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmergencyDetailsDialogComponent implements OnInit {
  readonly emergencyId = input.required<number>();
  readonly close = output<void>();

  protected readonly formatDateTime = formatDateTime;
  protected readonly formatBloodType = formatBloodType;
  protected readonly visible = signal(true);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly detail = signal<EmergencyDetail | null>(null);
  protected readonly responses = signal<DonorResponseDTO[]>([]);

  private readonly emergencyService = inject(EmergencyService);

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    const id = this.emergencyId();
    forkJoin({
      detail: this.emergencyService.getDetail(id),
      responses: this.emergencyService.getResponses(id),
    }).subscribe({
      next: ({ detail, responses }) => {
        this.detail.set(detail.data);
        this.responses.set(responses.data);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Failed to load emergency details');
        this.loading.set(false);
      },
    });
  }

  protected onHide(): void {
    this.visible.set(false);
    this.close.emit();
  }

  protected urgencyClass(urgency: string): string {
    const map: Record<string, string> = {
      CRITICAL: 'bg-red-100 text-red-700',
      HIGH: 'bg-orange-100 text-orange-700',
      MEDIUM: 'bg-yellow-100 text-yellow-700',
      LOW: 'bg-green-100 text-green-700',
    };
    return map[urgency] ?? 'bg-gray-100 text-gray-700';
  }
}