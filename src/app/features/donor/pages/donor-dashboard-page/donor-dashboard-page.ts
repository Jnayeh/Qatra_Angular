import { ChangeDetectionStrategy, Component, computed, inject, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ButtonDirective } from 'primeng/button';
import { AuthStore } from '@/app/core/auth/auth.store';
import { DonorStore } from '@/app/features/donor/donor.store';
import { BLOOD_TYPE_NAMES } from '@/app/shared/utils/blood-type-utils';
import { formatDate } from '@/app/shared/utils/date-utils';

const MILESTONE_TIERS = [
  { threshold: 1, label: 'First donation completed' },
  { threshold: 5, label: 'Regular donator' },
  { threshold: 10, label: 'Life saver' },
];

@Component({
  selector: 'app-donor-dashboard-page',
  standalone: true,
  imports: [ButtonDirective, RouterLink],
  templateUrl: './donor-dashboard-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DonorDashboardPageComponent implements OnInit {
  protected readonly store = inject(DonorStore);
  protected readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);
  protected readonly bloodTypeNames = BLOOD_TYPE_NAMES;
  protected readonly formatDate = formatDate;

  protected readonly profileChecklist = computed(() => {
    const items = [
      { label: 'Set blood type', done: !!this.store.profile()?.bloodType && this.store.profile()?.bloodType !== 'UNKNOWN', link: '/donor/blood-type' },
      { label: 'Set location', done: !!this.store.profile()?.city, link: '/donor/location' },
      { label: 'Health questionnaire', done: !!this.store.healthQuestionnaire(), link: '/donor/health-questionnaire' },
      { label: 'Notification preferences', done: !!this.store.profile()?.notificationPreferences, link: '/donor/notification-prefs' },
    ];
    const done = items.filter((i) => i.done).length;
    return { items, percent: Math.round((done / items.length) * 100) };
  });

  protected readonly greeting = computed(() => {
    const hour = Temporal.Now.zonedDateTimeISO().hour;
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  });

  protected readonly nextMilestone = computed(() => {
    const total = this.store.impact()?.totalDonations ?? 0;
    return MILESTONE_TIERS.find((m) => total < m.threshold)?.label ?? null;
  });

  protected readonly availabilityEmoji = computed(() => {
    switch (this.store.profile()?.availability) {
      case 'AVAILABLE': return 'pi pi-check-circle text-green-500';
      case 'TEMPORARILY_UNAVAILABLE': return 'pi pi-pause-circle text-amber-500';
      case 'VACATION_MODE': return 'pi pi-sun text-yellow-500';
      case 'PERMANENTLY_RESTRICTED': return 'pi pi-ban text-red-500';
      default: return 'pi pi-question-circle text-gray-400';
    }
  });

  protected readonly availabilityText = computed(() => {
    switch (this.store.profile()?.availability) {
      case 'AVAILABLE': return 'Ready to donate';
      case 'TEMPORARILY_UNAVAILABLE': return 'Taking a break';
      case 'VACATION_MODE': return 'On vacation';
      case 'PERMANENTLY_RESTRICTED': return 'Restricted';
      default: return 'Unknown';
    }
  });

  ngOnInit(): void {
    this.store.loadProfile();
    this.store.loadEligibility();
    this.store.loadImpact();
    this.store.loadHealthQuestionnaire();
  }
}
