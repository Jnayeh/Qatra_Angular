import { inject } from '@angular/core';
import { signalStore, withState, withMethods, withComputed, patchState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { pipe, switchMap, tap } from 'rxjs';
import type { Certificate, DonorProfile, EligibilityStatus, HealthQuestionnaire, ImpactSummary, NotificationPreferences } from '@/app/shared/models/donor.model';
import { DonorService } from '@/app/features/donor/donor.service';

interface DonorState {
  profile: DonorProfile | null;
  healthQuestionnaire: HealthQuestionnaire | null;
  eligibility: EligibilityStatus | null;
  impact: ImpactSummary | null;
  certificates: Certificate[];
  certTotalPages: number;
  certTotalElements: number;
  isLoading: boolean;
  loadedOnce: boolean;
  error: string | null;
}

const initialState: DonorState = {
  profile: null,
  healthQuestionnaire: null,
  eligibility: null,
  impact: null,
  certificates: [],
  certTotalPages: 0,
  certTotalElements: 0,
  isLoading: false,
  loadedOnce: false,
  error: null,
};

export const DonorStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed((store) => ({
    profileComplete: () => store.profile()?.profileComplete ?? false,
    bloodTypeVerified: () => store.profile()?.bloodTypeVerified ?? false,
    reliabilityScore: () => store.profile()?.reliabilityScore ?? 0,
  })),
  withMethods((store, donorService = inject(DonorService)) => ({
    loadProfile: rxMethod<void>(
      pipe(
        tap(() => patchState(store, { isLoading: true })),
        switchMap(() =>
          donorService.getMyProfile().pipe(
            tap({
              next: (res) => patchState(store, { profile: res.data, isLoading: false, loadedOnce: true }),
              error: () => patchState(store, { isLoading: false, error: 'Failed to load profile' }),
            }),
          ),
        ),
      ),
    ),

    loadHealthQuestionnaire: rxMethod<void>(
      pipe(
        tap(() => patchState(store, { isLoading: true })),
        switchMap(() =>
          donorService.getHealthQuestionnaire().pipe(
            tap({
              next: (res) => patchState(store, { healthQuestionnaire: res.data, isLoading: false }),
              error: () => patchState(store, { isLoading: false, error: 'Failed to load health questionnaire' }),
            }),
          ),
        ),
      ),
    ),

    loadEligibility: rxMethod<void>(
      pipe(
        tap(() => patchState(store, { isLoading: true })),
        switchMap(() =>
          donorService.getEligibility().pipe(
            tap({
              next: (res) => patchState(store, { eligibility: res.data, isLoading: false }),
              error: () => patchState(store, { isLoading: false, error: 'Failed to load eligibility' }),
            }),
          ),
        ),
      ),
    ),

    loadImpact: rxMethod<void>(
      pipe(
        tap(() => patchState(store, { isLoading: true })),
        switchMap(() =>
          donorService.getImpact().pipe(
            tap({
              next: (res) => patchState(store, { impact: res.data, isLoading: false }),
              error: () => patchState(store, { isLoading: false, error: 'Failed to load impact' }),
            }),
          ),
        ),
      ),
    ),

    loadCertificates: rxMethod<{ page?: number; size?: number }>(
      pipe(
        tap(() => patchState(store, { isLoading: true })),
        switchMap(({ page = 0, size = 10 }) =>
          donorService.getCertificates({ page, size }).pipe(
            tap({
              next: (res) => patchState(store, { certificates: res.data, certTotalPages: res.page?.totalPages ?? 0, certTotalElements: res.page?.totalElements ?? 0, isLoading: false }),
              error: () => patchState(store, { isLoading: false, error: 'Failed to load certificates' }),
            }),
          ),
        ),
      ),
    ),

    updateBloodType(bloodType: string) {
      return donorService.updateBloodType(bloodType).pipe(
        tap({
          next: (res) => {
            if (store.profile()) {
              patchState(store, {
                profile: { ...store.profile()!, bloodType: res.data.bloodType as any, bloodTypeVerified: res.data.bloodTypeVerified },
              });
            }
          },
          error: (err) => patchState(store, { error: err.friendlyMessage }),
        }),
      );
    },

    updateHealthQuestionnaire(data: Partial<HealthQuestionnaire>) {
      return donorService.updateHealthQuestionnaire(data).pipe(
        tap({
          next: (res) => patchState(store, { healthQuestionnaire: res.data }),
          error: (err) => patchState(store, { error: err.friendlyMessage }),
        }),
      );
    },

    updateAvailability(status: string) {
      return donorService.updateAvailability(status).pipe(
        tap({
          next: (res) => patchState(store, { profile: res.data }),
          error: (err) => patchState(store, { error: err.friendlyMessage }),
        }),
      );
    },

    updateLocation(data: { latitude: number; longitude: number; city?: string; country?: string }) {
      return donorService.updateLocation(data).pipe(
        tap({
          next: (res) => patchState(store, { profile: res.data }),
          error: (err) => patchState(store, { error: err.friendlyMessage }),
        }),
      );
    },

    updateNotificationPrefs(prefs: NotificationPreferences) {
      return donorService.updateNotificationPrefs(prefs).pipe(
        tap({
          next: (res) => patchState(store, { profile: res.data }),
          error: (err) => patchState(store, { error: err.friendlyMessage }),
        }),
      );
    },
  })),
);
