import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { Button } from 'primeng/button';
import { Tooltip } from 'primeng/tooltip';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthStore } from '@/app/core/auth/auth.store';

interface NavItem {
  label: string;
  path: string;
  icon: string;
  roles?: string[];
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [Button, Tooltip, RouterLink, RouterLinkActive],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SidebarComponent {
  readonly collapsed = input(false);
  readonly collapsedChange = output<boolean>();
  readonly authStore = inject(AuthStore);

  protected toggleCollapsed(): void {
    this.collapsedChange.emit(!this.collapsed());
  }

  private readonly iconMap: Record<string, string> = {
    dashboard: 'pi-th-large',
    person: 'pi-user',
    calendar_today: 'pi-calendar',
    warning: 'pi-exclamation-triangle',
    favorite: 'pi-heart-fill',
    local_hospital: 'pi-building',
    list_alt: 'pi-list',
    emergency: 'pi-exclamation-triangle',
    admin_panel_settings: 'pi-shield',
    people: 'pi-users',
    verified: 'pi-check-circle',
    history: 'pi-history',
    notifications: 'pi-bell',
    chart: 'pi-chart-bar',
    center: 'pi-building',
    envelope: 'pi-envelope',
    'pi-heartbeat': 'pi-heartbeat',
    'pi-cog': 'pi-cog',
  };

  protected iconClass(icon: string): string {
    return this.iconMap[icon] ?? 'pi-' + icon;
  }

  protected readonly allNavItems: NavItem[] = [
    { label: 'Dashboard', path: '/center-management/dashboard', icon: 'dashboard', roles: ['CENTER_STAFF', 'CENTER_ADMIN'] },
    { label: 'Staff Queue', path: '/center-management/appointments/queue', icon: 'list_alt', roles: ['CENTER_STAFF', 'CENTER_ADMIN'] },
    { label: 'Emergencies', path: '/center-management/emergencies', icon: 'emergency', roles: ['CENTER_STAFF', 'CENTER_ADMIN'] },
    { label: 'Manage Center', path: '/center-management/manage', icon: 'center', roles: ['CENTER_ADMIN'] },
    { label: 'Schedule & Slots', path: '/center-management/slots', icon: 'pi-calendar', roles: ['CENTER_ADMIN'] },
    { label: 'Staff Management', path: '/center-management/staff', icon: 'people', roles: ['CENTER_ADMIN'] },
    { label: 'Center Analytics', path: '/center-management/analytics', icon: 'chart', roles: ['CENTER_ADMIN'] },
    { label: 'Center Reports', path: '/center-management/reports', icon: 'chart', roles: ['CENTER_ADMIN'] },
    { label: 'Admin Dashboard', path: '/admin/dashboard', icon: 'admin_panel_settings', roles: ['SUPER_ADMIN'] },
    { label: 'Users', path: '/admin/users', icon: 'people', roles: ['SUPER_ADMIN'] },
    { label: 'Centers', path: '/admin/centers', icon: 'center', roles: ['SUPER_ADMIN'] },
    { label: 'Health Restrictions', path: '/admin/health-restrictions', icon: 'pi-shield', roles: ['SUPER_ADMIN'] },
    { label: 'Audit Logs', path: '/admin/audit-logs', icon: 'history', roles: ['SUPER_ADMIN'] },
    { label: 'GDPR Requests', path: '/admin/deletion-requests', icon: 'pi-trash', roles: ['SUPER_ADMIN'] },
    { label: 'Reports', path: '/admin/reports', icon: 'chart', roles: ['SUPER_ADMIN'] },
    { label: 'Forecasts', path: '/admin/forecasts', icon: 'chart', roles: ['SUPER_ADMIN'] },
    { label: 'Config', path: '/admin/config', icon: 'pi-cog', roles: ['SUPER_ADMIN'] },
  ];

  protected readonly activeRole = computed(() => {
    if (this.authStore.isSuperAdmin()) return 'SUPER_ADMIN';
    if (this.authStore.isCenterAdmin()) return 'CENTER_ADMIN';
    if (this.authStore.isCenterStaff()) return 'CENTER_STAFF';
    return 'DONOR';
  });

  protected readonly navItems = computed(() =>
    this.allNavItems.filter((item) => {
      if (!item.roles) return true;
      return item.roles.includes(this.activeRole());
    }),
  );
}
