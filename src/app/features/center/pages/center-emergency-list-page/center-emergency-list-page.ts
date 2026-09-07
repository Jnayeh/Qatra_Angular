import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { CenterService } from '@/app/features/center/center.service';
import { EmergencyService } from '@/app/features/emergency/emergency.service';
import { AuthStore } from '@/app/core/auth/auth.store';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { EmptyStateComponent } from '@/app/shared/components/empty-state/empty-state';
import { StatusBadgeComponent } from '@/app/shared/components/status-badge/status-badge';
import type { Emergency, EmergencyStatus } from '@/app/shared/models/emergency.model';

@Component({
  selector: 'app-center-emergency-list-page',
  standalone: true,
  imports: [CommonModule, Button, RouterLink, TableModule, LoadingSpinnerComponent, EmptyStateComponent, StatusBadgeComponent],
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
  protected readonly statusFilter = signal<EmergencyStatus | ''>('');
  protected readonly pageSize = 20;

  protected readonly statuses: EmergencyStatus[] = ['OPEN', 'FULFILLED', 'CANCELLED', 'EXPIRED'];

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

  protected nextPage(): void {
    if (this.page() < this.totalPages() - 1) {
      this.page.update((p) => p + 1);
      this.load();
    }
  }

  protected prevPage(): void {
    if (this.page() > 0) {
      this.page.update((p) => p - 1);
      this.load();
    }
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
}
