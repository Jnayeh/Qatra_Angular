import { inject } from '@angular/core';
import { signalStore, withState, withMethods, patchState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { pipe, switchMap, tap } from 'rxjs';
import type { Appointment, AppointmentStatus } from '@/app/shared/models/appointment.model';
import { AppointmentService } from '@/app/features/appointment/appointment.service';
import { DonorStore } from '@/app/features/donor/donor.store';

interface AppointmentState {
  myAppointments: Appointment[];
  totalPages: number;
  totalElements: number;
  activePage: number;
  activeSize: number;
  activeStatus: AppointmentStatus | null;
  lastBooking: Appointment | null;
  isLoading: boolean;
  error: string | null;
}

const initialState: AppointmentState = {
  myAppointments: [],
  totalPages: 0,
  totalElements: 0,
  activePage: 0,
  activeSize: 20,
  activeStatus: null,
  lastBooking: null,
  isLoading: false,
  error: null,
};

export const AppointmentStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withMethods((store, appointmentService = inject(AppointmentService), donorStore = inject(DonorStore)) => ({
    loadMyAppointments: rxMethod<{ page?: number; size?: number; status?: AppointmentStatus | null }>(
      pipe(
        tap(() => patchState(store, { isLoading: true, error: null })),
        switchMap(({ page = 0, size = 20, status = null }) =>
          appointmentService.getMyAppointments({ page, size, status }).pipe(
            tap({
              next: (res) =>
                patchState(store, {
                  myAppointments: res.data,
                  totalPages: res.page?.totalPages ?? 0,
                  totalElements: res.page?.totalElements ?? 0,
                  activePage: page,
                  activeSize: size,
                  activeStatus: status,
                  isLoading: false,
                }),
              error: () => patchState(store, { isLoading: false, error: 'Failed to load appointments' }),
            }),
          ),
        ),
      ),
    ),

    setLoading() {
      patchState(store, { isLoading: true, error: null });
    },

    bookAppointment(data: { type: 'REGULAR' | 'EMERGENCY'; slotId: number; emergencyId?: number }) {
      const donorId = donorStore.profile()?.id;
      if (!donorId) return;
      patchState(store, { isLoading: true, error: null });
      appointmentService.create({ ...data, donorId }).subscribe({
        next: (res) => patchState(store, { lastBooking: res.data, isLoading: false }),
        error: (err: { friendlyMessage?: string }) =>
          patchState(store, { isLoading: false, error: err.friendlyMessage ?? 'Failed to book appointment' }),
      });
    },

    cancelAppointment(id: number) {
      appointmentService.cancel(id).subscribe({
        next: () => this.loadMyAppointments({ page: store.activePage(), size: store.activeSize(), status: store.activeStatus() }),
        error: (err: { friendlyMessage?: string }) => patchState(store, { error: err.friendlyMessage ?? 'Failed to cancel' }),
      });
    },

    clearLastBooking() {
      patchState(store, { lastBooking: null });
    },
  })),
);
