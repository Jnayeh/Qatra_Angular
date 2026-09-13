import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { JsonPipe } from '@angular/common';
import type { SystemConfigEntry } from '@/app/shared/models/config.model';
import { AdminService } from '@/app/features/admin/admin.service';

@Component({
  selector: 'app-config-page',
  standalone: true,
  imports: [JsonPipe],
  template: `
    <div class="space-y-6">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">System Configuration</h1>
        <p class="text-sm text-gray-500 mt-1">View and manage system-wide configuration settings.</p>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        @for (entry of config(); track entry.key) {
          <div class="bg-white rounded-xl border border-gray-200 p-5">
            <span class="text-sm font-semibold text-gray-900">{{ entry.key }}</span>
            <p class="text-sm text-gray-500 mt-1">{{ entry.description }}</p>
            <pre class="mt-3 px-3 py-2 bg-gray-50 rounded-lg text-xs text-gray-700 font-mono overflow-x-auto">{{ entry.value | json }}</pre>
          </div>
        }
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfigPageComponent implements OnInit {
  private readonly adminService = inject(AdminService);
  protected readonly config = signal<SystemConfigEntry[]>([]);

  ngOnInit(): void {
    this.adminService.getConfig().subscribe((res) => this.config.set(res.data));
  }
}
