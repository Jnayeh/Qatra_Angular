import { ChangeDetectionStrategy, Component, effect, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Chart, registerables } from 'chart.js';
import { AdminService } from '@/app/features/admin/admin.service';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { BLOOD_TYPE_NAMES, formatBloodType } from '@/app/shared/utils/blood-type-utils';
import { yAxisMax } from '@/app/shared/utils/chart-scale';
import type { DemandForecast } from '@/app/shared/models/forecast.model';
import type { BloodType } from '@/app/shared/models/donor.model';
import type { CenterSummary } from '@/app/shared/models/center.model';
import { CenterService } from '@/app/features/center/center.service';
import { Select } from 'primeng/select';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
].map((label, i) => ({ label, value: i + 1 }));

Chart.register(...registerables);

@Component({
  selector: 'app-forecast-page',
  standalone: true,
  imports: [FormsModule, DecimalPipe, LoadingSpinnerComponent, Select],
  templateUrl: './forecast-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForecastPageComponent implements OnInit {
  private readonly adminService = inject(AdminService);
  private readonly centerService = inject(CenterService);

  protected readonly forecasts = signal<DemandForecast[]>([]);
  protected readonly loading = signal(true);
  protected readonly centers = signal<CenterSummary[]>([]);
  protected readonly bloodTypes = (Object.keys(BLOOD_TYPE_NAMES).filter(k => k !== 'UNKNOWN') as BloodType[])
    .map((bt) => ({ label: formatBloodType(bt), value: bt }));
  protected readonly months = MONTH_NAMES;
  protected readonly years = (() => {
    const current = Temporal.Now.plainDateISO().year;
    return [
      ...Array.from({ length: 3 }, (_, i) => current - 3 + i),
      current,
      current + 1,
    ].map((y) => ({ label: String(y), value: y }));
  })();

  protected filterBloodType: BloodType | null = null;
  protected filterCenterId: number | null = null;
  protected filterYear: number | null = null;
  protected filterMonth: number | null = null;

  readonly chartCanvas = viewChild<ElementRef<HTMLCanvasElement>>('demandChart');
  private chart: Chart<'bar'> | null = null;

  ngOnInit(): void {
    this.loadForecasts();
    this.centerService.getCenters({ size: 200, sortBy: 'name', sortDirection: 'asc' }).subscribe({
      next: (res) => this.centers.set(res.data),
      error: () => this.centers.set([]),
    });
  }

  constructor() {
    effect(() => {
      const data = this.forecasts();
      if (data.length && this.chartCanvas()) {
        this.initChart(data);
      }
    });
  }

  protected loadForecasts(): void {
    this.loading.set(true);
    const params: Record<string, string | number | boolean | undefined> = {};
    if (this.filterBloodType) params['bloodType'] = this.filterBloodType;
    if (this.filterCenterId) params['centerId'] = this.filterCenterId;
    if (this.filterYear) params['year'] = this.filterYear;
    if (this.filterMonth) params['month'] = this.filterMonth;

    this.adminService.getForecasts(params).subscribe({
      next: (res) => {
        this.forecasts.set(res.data ?? []);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected clearFilters(): void {
    this.filterBloodType = null;
    this.filterCenterId = null;
    this.filterYear = null;
    this.filterMonth = null;
    this.loadForecasts();
  }

  protected formatBloodType(bt: BloodType): string {
    return formatBloodType(bt);
  }

  protected formatPeriod(f: DemandForecast): string {
    if (f.forecastPeriodType === 'MONTH') return 'Monthly';
    const weekNames = ['', '1st week', '2nd week', '3rd week', '4th week'];
    return weekNames[f.weekNumber ?? 0] ?? `Week ${f.weekNumber ?? '?'}`;
  }

  private initChart(data: DemandForecast[]): void {
    const ctx = this.chartCanvas()?.nativeElement;
    if (!ctx) return;

    this.chart?.destroy();

    const monthly = data.filter(f => f.forecastPeriodType === 'MONTH');
    const byBloodType = new Map<string, number>();
    for (const f of monthly) {
      const key = formatBloodType(f.bloodType);
      byBloodType.set(key, (byBloodType.get(key) ?? 0) + f.predictedDemand);
    }

    const labels = Array.from(byBloodType.keys());
    const values = Array.from(byBloodType.values());
    const top = values.length ? Math.max(...values) : 0;
    const yScale = yAxisMax(top);

    this.chart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Predicted Demand (units)',
          data: values,
          backgroundColor: 'rgba(204, 0, 0, 0.7)',
          borderRadius: 6,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, suggestedMax: yScale } },
      },
    });
  }
}
