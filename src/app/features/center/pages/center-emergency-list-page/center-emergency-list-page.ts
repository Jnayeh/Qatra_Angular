import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { Textarea } from 'primeng/textarea';
import { Tooltip } from 'primeng/tooltip';
import { CenterService } from '@/app/features/center/center.service';
import { EmergencyService } from '@/app/features/emergency/emergency.service';
import { EmergencyDetailsDialogComponent } from '@/app/features/emergency/components/emergency-details-dialog/emergency-details-dialog';
import { AuthStore } from '@/app/core/auth/auth.store';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { EmptyStateComponent } from '@/app/shared/components/empty-state/empty-state';
import { StatusBadgeComponent } from '@/app/shared/components/status-badge/status-badge';
import { PaginatorComponent } from '@/app/shared/components/paginator/paginator';
import type { Emergency, EmergencyStatus } from '@/app/shared/models/emergency.model';
import { formatDateTime } from '@/app/shared/utils/date-utils';
import { formatBloodType } from '@/app/shared/utils/blood-type-utils';

type EmergencyAction = 'cancel' | 'resolve' | 'escalate';

@Component({
  selector: 'app-center-emergency-list-page',
  standalone: true,
  imports: [CommonModule, FormsModule, Button, Dialog, RouterLink, TableModule, Tooltip,
    EmergencyDetailsDialogComponent, LoadingSpinnerComponent, EmptyStateComponent, StatusBadgeComponent, PaginatorComponent],
  templateUrl: './center-emergency-list-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CenterEmergencyListPageComponent implements OnInit {
  private readonly emergencyService = inject(EmergencyService);
  private readonly centerService = inject(CenterService);
  private readonly route = inject(ActivatedRoute);
  protected readonly authStore = inject(AuthStore);

  protected readonly emergencies = signal<Emergency[]>([]);
  protected readonly loading = signal(true);
  protected readonly page = signal(0);
  protected readonly totalPages = signal(1);
  protected readonly totalElements = signal(0);
  protected readonly statusFilter = signal<EmergencyStatus | ''>('OPEN');
  protected readonly pageSize = 20;

  protected readonly selectedForDetails = signal<Emergency | null>(null);
  protected readonly confirmDialogOpen = signal(false);
  protected readonly actionEmergency = signal<Emergency | null>(null);
  protected readonly pendingAction = signal<EmergencyAction | null>(null);
  protected readonly resolveNotes = signal('');
  protected readonly busy = signal(false);

  protected readonly confirmHeader = computed(() => {
    const action = this.pendingAction();
    if (action === 'cancel') return 'Cancel Emergency?';
    if (action === 'resolve') return 'Resolve Emergency?';
    return 'Escalate Emergency?';
  });

  protected readonly statuses: EmergencyStatus[] = ['OPEN', 'FULFILLED', 'CANCELLED', 'EXPIRED'];
  protected readonly formatDateTime = formatDateTime;
  protected readonly formatBloodType = formatBloodType;

  private centerId = 0;

  ngOnInit(): void {
    this.centerId = Number(this.route.snapshot.params['id'] ?? 0);
    if (this.centerId) {
      this.load();
      return;
    }
    if (this.authStore.isCenterStaff()) {
      this.centerService.getMyStaffProfile().subscribe({
        next: (res) => { this.centerId = res.data.centerId; this.load(); },
        error: () => this.loading.set(false),
      });
    } else if (this.authStore.isCenterAdmin()) {
      this.centerService.getMyAdminProfile().subscribe({
        next: (res) => { this.centerId = res.data.centerId; this.load(); },
        error: () => this.loading.set(false),
      });
    }
  }

  protected onStatusChange(status: string): void {
    this.statusFilter.set(status as EmergencyStatus | '');
    this.page.set(0);
    this.load();
  }

  protected onPage(page: number): void {
    this.page.set(page);
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.emergencyService.getList({
      page: this.page(),
      size: this.pageSize,
      centerId: this.centerId,
      status: this.statusFilter() || undefined,
    }).subscribe({
      next: (res) => {
        this.emergencies.set(res.data);
        this.totalPages.set(res.page?.totalPages ?? 1);
        this.totalElements.set(res.page?.totalElements ?? 0);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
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

  protected showDetails(emergency: Emergency): void {
    this.selectedForDetails.set(emergency);
  }

  protected closeDetails(): void {
    this.selectedForDetails.set(null);
  }

  protected openAction(emergency: Emergency, action: EmergencyAction): void {
    this.actionEmergency.set(emergency);
    this.pendingAction.set(action);
    this.resolveNotes.set('');
    this.confirmDialogOpen.set(true);
  }

  protected closeConfirm(): void {
    if (this.busy()) return;
    this.confirmDialogOpen.set(false);
  }

  protected confirmAction(): void {
    const emergency = this.actionEmergency();
    const action = this.pendingAction();
    if (!emergency || !action) return;

    this.busy.set(true);
    const id = emergency.id;
    const request =
      action === 'cancel' ? this.emergencyService.cancelEmergency(id)
      : action === 'resolve' ? this.emergencyService.resolve(id, this.resolveNotes())
      : this.emergencyService.escalate(id);

    request.subscribe({
      next: () => {
        this.busy.set(false);
        this.confirmDialogOpen.set(false);
        this.load();
      },
      error: () => this.busy.set(false),
    });
  }
}
