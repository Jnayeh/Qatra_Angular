import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { ButtonDirective } from 'primeng/button';
import { RouterLink } from '@angular/router';
import { Chart, registerables } from 'chart.js';
import { StaffStore } from '@/app/features/appointment/staff.store';
import { EmergencyService } from '@/app/features/emergency/emergency.service';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { yAxisMax } from '@/app/shared/utils/chart-scale';
import type { AppointmentStatus } from '@/app/shared/models/appointment.model';

Chart.register(...registerables);

const STATUS_ORDER: AppointmentStatus[] = [
  'SCHEDULED',
  'CHECKED_IN',
  'IN_SCREENING',
  'COMPLETED',
  'NO_SHOW',
  'CANCELLED',
  'RESCHEDULED',
];

const STATUS_LABELS: Record<string, string> = {
  SCHEDULED: 'Scheduled',
  CHECKED_IN: 'Checked In',
  IN_SCREENING: 'Screened',
  COMPLETED: 'Completed',
  NO_SHOW: 'No Show',
  CANCELLED: 'Cancelled',
  RESCHEDULED: 'Rescheduled',
};

const STATUS_COLORS: Record<string, { fill: string; border: string }> = {
  SCHEDULED: { fill: 'rgba(234, 179, 8, 0.7)', border: 'rgba(234, 179, 8, 1)' },
  CHECKED_IN: { fill: 'rgba(59, 130, 246, 0.7)', border: 'rgba(59, 130, 246, 1)' },
  IN_SCREENING: { fill: 'rgba(249, 115, 22, 0.7)', border: 'rgba(249, 115, 22, 1)' },
  COMPLETED: { fill: 'rgba(34, 197, 94, 0.7)', border: 'rgba(34, 197, 94, 1)' },
  NO_SHOW: { fill: 'rgba(239, 68, 68, 0.7)', border: 'rgba(239, 68, 68, 1)' },
  CANCELLED: { fill: 'rgba(156, 163, 175, 0.7)', border: 'rgba(156, 163, 175, 1)' },
  RESCHEDULED: { fill: 'rgba(139, 92, 246, 0.7)', border: 'rgba(139, 92, 246, 1)' },
};

interface SlotMl {
  slot: string;
  ml: number;
}

@Component({
  selector: 'app-staff-dashboard-page',
  standalone: true,
  imports: [ButtonDirective, RouterLink, LoadingSpinnerComponent],
  templateUrl: './staff-dashboard-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StaffDashboardPageComponent implements OnInit, OnDestroy {
  private readonly staffStore = inject(StaffStore);
  private readonly emergencyService = inject(EmergencyService);

  protected readonly isLoading = computed(
    () => this.staffStore.isLoading() || (this.staffStore.centerId() == null && !this.staffStore.error()),
  );
  protected readonly activeEmergencies = signal(0);

  protected readonly todayDonations = computed(
    () => this.staffStore.queue().filter((a) => a.status === 'COMPLETED' && a.outcome === 'COMPLETED').length,
  );

  protected readonly mlCollectedToday = computed(() =>
    this.staffStore.queue().reduce(
      (total, a) => (a.outcome === 'COMPLETED' ? total + (a.mlCollected ?? 0) : total),
      0,
    ),
  );

  protected readonly nextAppointment = computed<{ id: number; donor: string; slotTime: string } | null>(() => {
    const upcoming = this.staffStore
      .queue()
      .filter((a) => a.status === 'SCHEDULED')
      .sort((a, b) => (a.slotTime ?? '').localeCompare(b.slotTime ?? ''));
    const next = upcoming[0];
    if (!next) return null;
    return {
      id: next.id,
      donor:
        next.donorDisplayName ||
        (next.donorFirstName && next.donorLastName
          ? `${next.donorFirstName} ${next.donorLastName}`
          : `Donor #${next.donorId}`),
      slotTime: next.slotTime ?? next.slotName ?? '',
    };
  });

  protected readonly statusBreakdown = computed(() => {
    const counts = new Map<AppointmentStatus, number>();
    for (const item of this.staffStore.queue()) {
      counts.set(item.status, (counts.get(item.status) ?? 0) + 1);
    }
    return STATUS_ORDER.filter((status) => (counts.get(status) ?? 0) > 0).map((status) => ({
      status,
      label: STATUS_LABELS[status] ?? status,
      count: counts.get(status) ?? 0,
    }));
  });

  protected readonly mlBySlot = computed<SlotMl[]>(() => {
    const bySlot = new Map<string, number>();
    for (const item of this.staffStore.queue()) {
      if (item.status !== 'COMPLETED' || item.outcome !== 'COMPLETED') continue;
      const slot = item.slotTime ?? item.slotName ?? (item.slotId != null ? `Slot #${item.slotId}` : '—');
      bySlot.set(slot, (bySlot.get(slot) ?? 0) + (item.mlCollected ?? 0));
    }
    return [...bySlot.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([slot, ml]) => ({ slot, ml }));
  });

  protected readonly statusChartEmpty = computed(() => this.statusBreakdown().length === 0);
  protected readonly slotChartEmpty = computed(() => this.mlBySlot().length === 0);

  protected readonly statusCanvas = viewChild<ElementRef<HTMLCanvasElement>>('statusChart');
  protected readonly slotCanvas = viewChild<ElementRef<HTMLCanvasElement>>('slotChart');

  private statusChart: Chart<'doughnut'> | null = null;
  private slotChart: Chart<'bar'> | null = null;

  constructor() {
    // Charts react to the queue data and to the canvases appearing in the view.
    effect(() => this.renderStatusChart());
    effect(() => this.renderSlotChart());

    // Emergencies are loaded as soon as the staff profile resolves the center.
    effect(() => {
      const centerId = this.staffStore.centerId();
      if (centerId == null) return;
      this.emergencyService.getList({ centerId, status: 'OPEN', size: 100 }).subscribe({
        next: (res) => this.activeEmergencies.set(res.page?.totalElements ?? res.data.length),
        error: () => {},
      });
    });
  }

  ngOnInit(): void {
    this.staffStore.loadQueue({ page: 1, size: 50 });
  }

  ngOnDestroy(): void {
    this.statusChart?.destroy();
    this.statusChart = null;
    this.slotChart?.destroy();
    this.slotChart = null;
  }

  protected get queue() {
    return this.staffStore.queue;
  }

  private renderStatusChart(): void {
    const canvas = this.statusCanvas();
    const data = this.statusBreakdown();

    this.statusChart?.destroy();
    this.statusChart = null;
    if (!canvas || data.length === 0) return;

    this.statusChart = new Chart(canvas.nativeElement, {
      type: 'doughnut',
      data: {
        labels: data.map((d) => d.label),
        datasets: [
          {
            data: data.map((d) => d.count),
            backgroundColor: data.map((d) => STATUS_COLORS[d.status]?.fill ?? 'rgba(156, 163, 175, 0.7)'),
            borderColor: data.map((d) => STATUS_COLORS[d.status]?.border ?? 'rgba(156, 163, 175, 1)'),
            borderWidth: 1,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } },
      },
    });
  }

  private renderSlotChart(): void {
    const canvas = this.slotCanvas();
    const data = this.mlBySlot();

    this.slotChart?.destroy();
    this.slotChart = null;
    if (!canvas || data.length === 0) return;

    const top = Math.max(...data.map((d) => d.ml));
    this.slotChart = new Chart(canvas.nativeElement, {
      type: 'bar',
      data: {
        labels: data.map((d) => d.slot),
        datasets: [
          {
            label: 'ML collected',
            data: data.map((d) => d.ml),
            backgroundColor: 'rgba(239, 68, 68, 0.7)',
            borderColor: 'rgba(239, 68, 68, 1)',
            borderWidth: 1,
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, suggestedMax: yAxisMax(top) } },
      },
    });
  }

  protected statusColor(status: string): string {
    switch (status) {
      case 'SCHEDULED': return 'bg-blue-100 text-blue-700';
      case 'CHECKED_IN': return 'bg-yellow-100 text-yellow-700';
      case 'IN_SCREENING': return 'bg-orange-100 text-orange-700';
      case 'COMPLETED': return 'bg-green-100 text-green-700';
      case 'CANCELLED': return 'bg-gray-100 text-gray-500';
      case 'NO_SHOW': return 'bg-red-100 text-red-700';
      default: return 'bg-gray-100 text-gray-500';
    }
  }
}
