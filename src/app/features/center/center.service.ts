import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import type { Observable } from 'rxjs';
import type { ApiResponse } from '@/app/shared/models/api-response.model';
import type { BloodDonationCenter, CenterDetail, CenterSummary, ClosureResult, ClosureRequest, Slot, StaffProfile, CenterAdminProfile } from '@/app/shared/models/center.model';
import { ApiService } from '@/app/core/http/api.service';
import { environment } from '@/environments/environment';

@Injectable({ providedIn: 'root' })
export class CenterService {
  private readonly api = inject(ApiService);
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.baseUrl;

  getCenters(params?: Record<string, string | number | boolean | undefined>): Observable<ApiResponse<CenterSummary[]>> {
    return this.api.getPage('/api/v1/centers', params);
  }

  getPublicCenters(lat?: number, lng?: number): Observable<ApiResponse<CenterSummary[]>> {
    const params: Record<string, string | number | boolean | undefined> = {};
    if (lat != null) params['lat'] = lat;
    if (lng != null) params['lng'] = lng;
    return this.api.get('/api/v1/centers/public', params);
  }

  getCenter(id: number): Observable<ApiResponse<CenterDetail>> {
    return this.api.get(`/api/v1/centers/${id}`);
  }

  createCenter(data: Partial<BloodDonationCenter>): Observable<ApiResponse<BloodDonationCenter>> {
    return this.api.post('/api/v1/centers', data);
  }

  updateCenter(id: number, data: Partial<BloodDonationCenter>): Observable<ApiResponse<BloodDonationCenter>> {
    return this.api.put(`/api/v1/centers/${id}`, data);
  }

  updateCenterStatus(id: number, status: string): Observable<ApiResponse<void>> {
    return this.api.patch(`/api/v1/centers/${id}/status`, { status });
  }

  deleteCenter(id: number): Observable<ApiResponse<string>> {
    return this.api.delete(`/api/v1/centers/${id}`);
  }

  getSlots(centerId: number, params?: Record<string, string | number | boolean | undefined>): Observable<ApiResponse<Slot[]>> {
    return this.api.get(`/api/v1/centers/${centerId}/slots`, params);
  }

  blockSlot(centerId: number, slotId: number, isBlocked: boolean): Observable<ApiResponse<Slot>> {
    return this.api.patch(`/api/v1/centers/${centerId}/slots/${slotId}/block`, { isBlocked });
  }

  addClosure(centerId: number, data: ClosureRequest): Observable<ApiResponse<ClosureResult>> {
    return this.api.post(`/api/v1/centers/${centerId}/closures`, data);
  }

  getPendingCenters(): Observable<ApiResponse<CenterSummary[]>> {
    return this.api.getPage('/api/v1/centers/pending');
  }

  approveCenter(id: number, approved: boolean, reason?: string): Observable<ApiResponse<CenterDetail>> {
    return this.api.patch(`/api/v1/centers/${id}/approve`, { approved, reason });
  }

  getStaff(centerId: number): Observable<ApiResponse<StaffProfile[]>> {
    return this.api.get(`/api/v1/centers/${centerId}/staff`);
  }

  addStaff(centerId: number, userId: number): Observable<ApiResponse<StaffProfile>> {
    return this.api.post(`/api/v1/centers/${centerId}/staff`, { userId });
  }

  removeStaff(centerId: number, userId: number): Observable<ApiResponse<string>> {
    return this.api.delete(`/api/v1/centers/${centerId}/staff/${userId}`);
  }

  getAdmins(centerId: number): Observable<ApiResponse<CenterAdminProfile[]>> {
    return this.api.get(`/api/v1/centers/${centerId}/admins`);
  }

  assignAdmin(centerId: number, userId: number): Observable<ApiResponse<CenterAdminProfile>> {
    return this.api.post(`/api/v1/centers/${centerId}/admins`, { userId });
  }

  removeAdmin(centerId: number, userId: number): Observable<ApiResponse<string>> {
    return this.api.delete(`/api/v1/centers/${centerId}/admins/${userId}`);
  }

  getMyStaffProfile(): Observable<ApiResponse<StaffProfile>> {
    return this.api.get('/api/v1/staff/me');
  }

  getMyAdminProfile(): Observable<ApiResponse<CenterAdminProfile>> {
    return this.api.get('/api/v1/admin/me');
  }

  getReport(centerId: number, startDate: string, endDate: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/api/v1/centers/${centerId}/report`, {
      params: { startDate, endDate },
      responseType: 'blob',
    });
  }
}
