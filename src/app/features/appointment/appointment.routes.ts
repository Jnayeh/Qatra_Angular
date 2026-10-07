import type { Routes } from '@angular/router';
import { roleGuard } from '@/app/core/auth/guards/role.guard';

export default [
  { path: '', redirectTo: 'my-appointments', pathMatch: 'full' },
  {
    path: 'staff-dashboard',
    canActivate: [roleGuard('CENTER_STAFF', 'CENTER_ADMIN')],
    loadComponent: () => import('@/app/features/appointment/pages/staff-dashboard-page/staff-dashboard-page').then((m) => m.StaffDashboardPageComponent),
  },
  {
    path: 'book',
    loadComponent: () => import('@/app/features/appointment/pages/appointment-booking-page/appointment-booking-page').then((m) => m.AppointmentBookingPageComponent),
  },
  {
    path: 'my-appointments',
    loadComponent: () => import('@/app/features/appointment/pages/donor-appointments-page/donor-appointments-page').then((m) => m.DonorAppointmentsPageComponent),
  },
  {
    path: 'staff-queue',
    canActivate: [roleGuard('CENTER_STAFF', 'CENTER_ADMIN')],
    loadComponent: () => import('@/app/features/appointment/pages/staff-queue-page/staff-queue-page').then((m) => m.StaffQueuePageComponent),
  },
  {
    path: 'scan/:id',
    canActivate: [roleGuard('CENTER_STAFF', 'CENTER_ADMIN')],
    loadComponent: () => import('@/app/features/appointment/pages/scan-details-page/scan-details-page').then((m) => m.ScanDetailsPageComponent),
  },
  {
    path: ':id/screening',
    canActivate: [roleGuard('CENTER_STAFF', 'CENTER_ADMIN')],
    loadComponent: () => import('@/app/features/appointment/pages/screening-page/screening-page').then((m) => m.ScreeningPageComponent),
  },
  {
    path: ':id/complete',
    canActivate: [roleGuard('CENTER_STAFF', 'CENTER_ADMIN')],
    loadComponent: () => import('@/app/features/appointment/pages/completion-page/completion-page').then((m) => m.CompletionPageComponent),
  },
  {
    path: ':id/reschedule',
    loadComponent: () => import('@/app/features/appointment/pages/reschedule-page/reschedule-page').then((m) => m.ReschedulePageComponent),
  },
] as Routes;
