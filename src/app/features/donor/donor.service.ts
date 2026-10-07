import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, tap } from 'rxjs';
import type { ApiResponse } from '@/app/shared/models/api-response.model';
import type {
  Certificate,
  DonorDetail,
  DonorProfile,
  EligibilityStatus,
  HealthQuestionnaire,
  ImpactSummary,
  NotificationPreferences,
} from '@/app/shared/models/donor.model';
import { ApiService } from '@/app/core/http/api.service';
import { AuthStore } from '@/app/core/auth/auth.store';
import { nowUTC } from '@/app/shared/utils/date-utils';
import { environment } from '@/environments/environment';

@Injectable({ providedIn: 'root' })
export class DonorService {
  private readonly api = inject(ApiService);
  private readonly authStore = inject(AuthStore);
  private readonly http = inject(HttpClient);

  // ponytail: in-memory cache of /donors/me, keyed by userId so it never crosses logout/login
  private cachedProfile: { userId?: number; profile: DonorProfile } | null = null;

  getDonorById(id: number): Observable<ApiResponse<DonorDetail>> {
    return this.api.get(`/api/v1/donors/${id}`);
  }

  getMyProfile(): Observable<ApiResponse<DonorProfile>> {
    const userId = this.authStore.user()?.id;
    const cached = this.cachedProfile;
    if (cached && cached.userId === userId) {
      return of<ApiResponse<DonorProfile>>({
        success: true,
        data: cached.profile,
        message: 'Cached profile',
        timestamp: nowUTC().toString(),
      });
    }
    return this.api.get<DonorProfile>('/api/v1/donors/me').pipe(
      tap((res) => { this.cachedProfile = { userId, profile: res.data }; }),
    );
  }

  private invalidateProfileCache(): void {
    this.cachedProfile = null;
  }

  updateMyProfile(data: { displayName: string; phone: string }): Observable<ApiResponse<DonorProfile>> {
    return this.api.put<DonorProfile>('/api/v1/donors/me', data).pipe(tap(() => this.invalidateProfileCache()));
  }

  updateBloodType(bloodType: string): Observable<ApiResponse<DonorProfile>> {
    return this.api.put<DonorProfile>('/api/v1/donors/me/blood-type', { bloodType }).pipe(tap(() => this.invalidateProfileCache()));
  }

  /** Center staff/admin: confirm (and optionally correct) a donor's blood type. */
  confirmBloodType(donorId: number, bloodType: string): Observable<ApiResponse<DonorProfile>> {
    return this.api.put<DonorProfile>(`/api/v1/donors/${donorId}/blood-type`, { bloodType });
  }

  updateLocation(data: { latitude: number; longitude: number; city?: string; country?: string }): Observable<ApiResponse<DonorProfile>> {
    return this.api.put<DonorProfile>('/api/v1/donors/me/location', data).pipe(tap(() => this.invalidateProfileCache()));
  }

  updateAvailability(status: string): Observable<ApiResponse<DonorProfile>> {
    return this.api.put<DonorProfile>('/api/v1/donors/me/availability', { status }).pipe(tap(() => this.invalidateProfileCache()));
  }

  updateNotificationPrefs(prefs: NotificationPreferences): Observable<ApiResponse<DonorProfile>> {
    return this.api.put<DonorProfile>('/api/v1/donors/me/notification-prefs', { preferences: prefs }).pipe(tap(() => this.invalidateProfileCache()));
  }

  getHealthQuestionnaire(): Observable<ApiResponse<HealthQuestionnaire>> {
    return this.api.get('/api/v1/donors/me/health-questionnaire');
  }

  updateHealthQuestionnaire(data: Partial<HealthQuestionnaire>): Observable<ApiResponse<HealthQuestionnaire>> {
    return this.api.put<HealthQuestionnaire>('/api/v1/donors/me/health-questionnaire', data).pipe(tap(() => this.invalidateProfileCache()));
  }

  getEligibility(): Observable<ApiResponse<EligibilityStatus>> {
    return this.api.get('/api/v1/donors/me/eligibility');
  }

  getImpact(): Observable<ApiResponse<ImpactSummary>> {
    return this.api.get('/api/v1/donors/me/impact');
  }

  getCertificates(params?: { page?: number; size?: number }): Observable<ApiResponse<Certificate[]>> {
    return this.api.get('/api/v1/donors/me/certificates', params);
  }

  downloadCertificate(id: number): Observable<Blob> {
    return this.http.get(`${environment.baseUrl}/api/v1/donors/me/certificates/${id}/download`, { responseType: 'blob' });
  }

  requestAccountDeletion(): Observable<ApiResponse<unknown>> {
    const userId = this.authStore.user()?.id;
    return this.api.post('/api/v1/system/gdpr/request', { userId, reason: 'User requested account deletion' });
  }
}
