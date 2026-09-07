import { ChangeDetectionStrategy, Component, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Chart, registerables } from 'chart.js';
import { AdminService } from '@/app/features/admin/admin.service';
import { LoadingSpinnerComponent } from '@/app/shared/components/loading-spinner/loading-spinner';
import { BLOOD_TYPE_NAMES, formatBloodType } from '@/app/shared/utils/blood-type-utils';
import { yAxisMax } from '@/app/shared/utils/chart-scale';
import type { DemandForecast } from '@/app/shared/models/forecast.model';
import type { BloodType } from '@/app/shared/models/donor.model';
import { Select } from 'primeng/select';
import { InputNumber } from 'primeng/inputnumber';

Chart.register(...registerables);

@Component({
  selector: 'app-forecast-page',
  standalone: true,
  imports: [FormsModule, DecimalPipe, LoadingSpinnerComponent, Select, InputNumber],
  templateUrl: './forecast-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForecastPageComponent implements OnInit {
  private readonly adminService = inject(AdminService);

  protected readonly forecasts = signal<DemandForecast[]>([]);
  protected readonly loading = signal(true);
  protected readonly bloodTypes = Object.keys(BLOOD_TYPE_NAMES).filter(k => k !== 'UNKNOWN') as BloodType[];

  protected filterBloodType: BloodType | null = null;
  protected filterYear: number | null = null;
  protected filterMonth: number | null = null;

  readonly chartCanvas = viewChild<ElementRef<HTMLCanvasElement>>('demandChart');
  private chart: Chart<'bar'> | null = null;

  ngOnInit(): void {
    this.loadForecasts();
  }

  protected loadForecasts(): void {
    this.loading.set(true);
    const params: Record<string, string | number | boolean | undefined> = {};
    if (this.filterBloodType) params['bloodType'] = this.filterBloodType;
    if (this.filterYear) params['year'] = this.filterYear;
    if (this.filterMonth) params['month'] = this.filterMonth;

    this.adminService.getForecasts(params).subscribe({
      next: (res) => {
        this.forecasts.set(res.data ?? []);
        this.loading.set(false);
        setTimeout(() => this.initChart(res.data ?? []));
      },
      error: () => this.loading.set(false),
    });
  }

  protected clearFilters(): void {
    this.filterBloodType = null;
    this.filterYear = null;
    this.filterMonth = null;
    this.loadForecasts();
  }

  protected formatBloodType(bt: BloodType): string {
    return formatBloodType(bt);
  }

  protected formatPeriod(f: DemandForecast): string {
    if (f.forecastPeriodType === 'MONTH') return 'Monthly';
    const weekNames = ['', 'Week 1 (1-7)', 'Week 2 (8-15)', 'Week 3 (16-21)', 'Week 4 (22-end)'];
    return weekNames[f.weekNumber ?? 0] ?? 'Week ?';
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
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, suggestedMax: yScale } },
      },
    });
  }
}
