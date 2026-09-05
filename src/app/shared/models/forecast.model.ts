import type { BloodType } from './donor.model';

export type ForecastPeriodType = 'WEEK' | 'MONTH';

export interface DemandForecast {
  id: number;
  bloodType: BloodType;
  centerId: number | null;
  city: string | null;
  country: string | null;
  forecastPeriodType: ForecastPeriodType;
  weekNumber: number | null;
  year: number;
  month: number;
  predictedDemand: number;
  confidence: number | null;
  generatedAt: string;
}
