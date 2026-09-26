import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {Observable, timeout} from 'rxjs';
import type { ApiResponse } from '@/app/shared/models/api-response.model';
import type { Appointment, AppointmentRequest, AppointmentStatus, HealthScreening, CompletionRequest, ScreeningRequest } from '@/app/shared/models/appointment.model';
import { ApiService } from '@/app/core/http/api.service';
import { DonorStore } from '@/app/features/donor/donor.store';
import { environment } from '@/environments/environment';

@Injectable({ providedIn: 'root' })
export class AppointmentService {
  private readonly api = inject(ApiService);
  private readonly donorStore = inject(DonorStore);
  private readonly http = inject(HttpClient);

  create(data: AppointmentRequest): Observable<ApiResponse<Appointment>> {
    return this.api.post('/api/v1/appointments', data);
  }

  getList(params?: Record<string, string | number | boolean | undefined>): Observable<ApiResponse<Appointment[]>> {
    return this.api.getPage('/api/v1/appointments', params);
  }

  getDetail(id: number): Observable<ApiResponse<Appointment>> {
    return this.api.get(`/api/v1/appointments/${id}`);
  }

  reschedule(id: number, slotId: number): Observable<ApiResponse<Appointment>> {
    return this.api.put(`/api/v1/appointments/${id}/reschedule`, { slotId });
  }

  cancel(id: number): Observable<ApiResponse<Appointment>> {
    return this.api.post(`/api/v1/appointments/${id}/cancel`);
  }

  checkIn(id: number): Observable<ApiResponse<Appointment>> {
    return this.api.post(`/api/v1/appointments/${id}/check-in`);
  }

  markNoShow(id: number): Observable<ApiResponse<Appointment>> {
    return this.api.post(`/api/v1/appointments/${id}/no-show`);
  }

  addScreening(id: number, data: ScreeningRequest): Observable<ApiResponse<HealthScreening>> {
    return this.api.post(`/api/v1/appointments/${id}/screening-results`, data);
  }

  complete(id: number, data: CompletionRequest): Observable<ApiResponse<Appointment>> {
    return this.api.post(`/api/v1/appointments/${id}/complete`, data);
  }

  getMyAppointments(params?: { page?: number; size?: number; status?: AppointmentStatus | null }): Observable<ApiResponse<Appointment[]>> {
    const donorId = this.donorStore.profile()?.id;
    if (!donorId) {
      throw new Error('Donor profile not loaded. Please ensure you are logged in and your profile is loaded.');
    }
    const queryParams: Record<string, string | number | boolean | undefined> = {};
    if (params?.page != null) queryParams['page'] = params.page;
    if (params?.size != null) queryParams['size'] = params.size;
    if (params?.status) queryParams['status'] = params.status;
    return this.api.getPage(`/api/v1/appointments/by-donor/${donorId}`, queryParams);
  }

  getQueue(params: { centerId: number; fromDate?: string; toDate?: string; page?: number; size?: number }): Observable<ApiResponse<Appointment[]>> {
    return this.api.getPage('/api/v1/appointments/queue', params);
  }
}
