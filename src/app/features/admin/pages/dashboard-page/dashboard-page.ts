import { ChangeDetectionStrategy, Component, effect, ElementRef, inject, OnDestroy, OnInit, signal, viewChild } from '@angular/core';
import { DecimalPipe, CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { Chart, registerables } from 'chart.js';
import { AdminService } from '@/app/features/admin/admin.service';
import type { MetricsResponse } from '@/app/shared/models/analytics.model';
import { AuthStore } from '@/app/core/auth/auth.store';
import { yAxisMax } from '@/app/shared/utils/chart-scale';

Chart.register(...registerables);

type Period = 'today' | 'week' | 'month' | 'all';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [ButtonDirective, RouterLink, DecimalPipe, CommonModule],
  templateUrl: './dashboard-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPageComponent implements OnInit {
  private readonly adminService = inject(AdminService);
  protected readonly authStore = inject(AuthStore);
  protected readonly metrics = signal<MetricsResponse[]>([]);
  protected readonly isLoading = signal(true);

  protected readonly period = signal<Period>('today');
  protected readonly periods: { value: Period; label: string }[] = [
    { value: 'today', label: 'Today' },
    { value: 'week', label: 'This Week' },
    { value: 'month', label: 'This Month' },
    { value: 'all', label: 'All Time' },
  ];

  readonly barCanvas = viewChild<ElementRef<HTMLCanvasElement>>('barChart');
  readonly pieCanvas = viewChild<ElementRef<HTMLCanvasElement>>('pieChart');

  private barChart: Chart<'bar'> | null = null;
  private pieChart: Chart<'doughnut'> | null = null;

  constructor() {
    effect(() => {
      const data = this.metrics();
      if (data.length && (this.barCanvas() || this.pieCanvas())) {
        this.renderCharts(data);
      }
    });
  }

  ngOnInit(): void {
    this.adminService.getMetrics().subscribe({
      next: (res) => {
        this.metrics.set(res.data);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  protected getMetric(name: string): MetricsResponse | undefined {
    return this.metrics().find((m) => m.metricName === name);
  }

  protected periodValue(m: MetricsResponse | undefined): number {
    if (!m) return 0;
    switch (this.period()) {
      case 'week': return m.thisWeek;
      case 'month': return m.thisMonth;
      case 'all': return m.total;
      default: return m.today;
    }
  }

  protected periodLabel(): string {
    return this.periods.find((p) => p.value === this.period())?.label ?? '';
  }

  protected onPeriodChange(value: string): void {
    this.period.set(value as Period);
  }

  private renderCharts(data: MetricsResponse[]): void {
    this.renderBarChart(data);
    this.renderPieChart();
  }

  private renderBarChart(data: MetricsResponse[]): void {
    const ctx = this.barCanvas()?.nativeElement;
    if (!ctx) return;
    const shown = data.slice(0, 6);
    const values = shown.map((m) => this.periodValue(m));
      const top = values.length ? Math.max(...values) : 0;
      const yScale = yAxisMax(top);
    this.barChart?.destroy();
    this.barChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: shown.map((m) => m.metricName.replace(/_/g, ' ')),
        datasets: [{ label: this.periodLabel(), data: values, backgroundColor: 'rgba(204, 0, 0, 0.7)', borderRadius: 6 }],
      },
      options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, suggestedMax: yScale } } },
    });
  }

  private renderPieChart(): void {
    const pieCtx = this.pieCanvas()?.nativeElement;
    if (!pieCtx) return;
    const completed = this.periodValue(this.getMetric('APPOINTMENT_COMPLETED'));
    const total = this.periodValue(this.getMetric('APPOINTMENT_BOOKED'));
    const hasData = total > 0;
    const rate = hasData ? Math.round((completed / total) * 100) : 0;
    this.pieChart?.destroy();
    this.pieChart = new Chart(pieCtx, {
      type: 'doughnut',
      data: {
        labels: hasData ? ['Completed', 'Not Completed'] : ['No data'],
        datasets: [{
          data: hasData ? [rate, 100 - rate] : [100],
          backgroundColor: hasData ? ['rgba(34, 197, 94, 0.7)', 'rgba(107, 114, 128, 0.3)'] : ['rgba(107, 114, 128, 0.15)'],
          borderWidth: 0,
        }],
      },
      options: { responsive: true, maintainAspectRatio: false, cutout: '50%', plugins: { legend: { position: 'bottom' } } },
    });
  }
}
