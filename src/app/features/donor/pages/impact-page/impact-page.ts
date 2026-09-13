import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { Chart, registerables } from 'chart.js';
import { DonorStore } from '@/app/features/donor/donor.store';

Chart.register(...registerables);

const TYPE_LABELS: Record<string, string> = {
  REGULAR: 'Regular',
  EMERGENCY: 'Emergency',
};

const TYPE_COLORS: Record<string, string> = {
  REGULAR: 'rgba(59, 130, 246, 0.7)',
  EMERGENCY: 'rgba(239, 68, 68, 0.7)',
};

const TYPE_COLOR_BY_LABEL: Record<string, string> = Object.fromEntries(
  Object.entries(TYPE_COLORS).map(([key, color]) => [TYPE_LABELS[key] ?? key, color]),
);

interface ChartData {
  labels: string[];
  values: number[];
}

@Component({
  selector: 'app-impact-page',
  standalone: true,
  imports: [],
  templateUrl: './impact-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImpactPageComponent implements OnInit {
  protected readonly store = inject(DonorStore);

  readonly donutCanvas = viewChild<ElementRef<HTMLCanvasElement>>('donutChart');
  readonly barCanvas = viewChild<ElementRef<HTMLCanvasElement>>('barChart');

  protected readonly donutData = computed<ChartData>(() => {
    const byType = this.store.impact()?.donationsByType ?? {};
    return {
      labels: Object.keys(byType).map((k) => TYPE_LABELS[k] ?? k),
      values: Object.values(byType),
    };
  });

  protected readonly monthlyData = computed<ChartData>(() => {
    const monthly = this.store.impact()?.monthlyDonations ?? {};
    const monthNames = (iso: string): string =>
      new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, 1).toLocaleString('en', { month: 'short' });
    return {
      labels: Object.keys(monthly).map(monthNames),
      values: Object.values(monthly),
    };
  });

  protected readonly hasDonutData = computed<boolean>(() => this.donutData().values.some((v) => (v ?? 0) > 0));
  protected readonly hasMonthlyData = computed<boolean>(() => this.monthlyData().values.some((v) => (v ?? 0) > 0));

  private donutChart: Chart<'doughnut'> | null = null;
  private barChart: Chart<'bar'> | null = null;

  private readonly renderEffect = effect(() => {
    this.donutData();
    this.monthlyData();
    this.donutCanvas();
    this.barCanvas();
    this.renderCharts();
  });

  ngOnInit(): void {
    this.store.loadImpact();
  }

  private renderCharts(): void {
    this.renderDonutChart();
    this.renderBarChart();
  }

  private renderDonutChart(): void {
    if (!this.hasDonutData()) return;
    const canvas = this.donutCanvas()?.nativeElement;
    if (!canvas) return;
    this.donutChart?.destroy();
    this.donutChart = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: this.donutData().labels,
        datasets: [{
          data: this.donutData().values,
          backgroundColor: this.donutData().labels.map((l) => TYPE_COLOR_BY_LABEL[l] ?? 'rgba(148, 163, 184, 0.7)'),
        }],
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } },
    });
  }

  private renderBarChart(): void {
    if (!this.hasMonthlyData()) return;
    const canvas = this.barCanvas()?.nativeElement;
    if (!canvas) return;
    this.barChart?.destroy();
    this.barChart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: this.monthlyData().labels,
        datasets: [{
          label: 'Donations',
          data: this.monthlyData().values,
          backgroundColor: 'rgba(239, 68, 68, 0.7)',
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
      },
    });
  }
}