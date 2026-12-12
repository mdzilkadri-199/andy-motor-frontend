import { Component, Input, Output, EventEmitter, HostListener, ElementRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Auth } from '../../core/services/auth';

interface NavItem {
  label: string;
  route?: string;
  icon?: string;
  roles?: string[];
}

interface NavGroup {
  label: string | null;
  items: NavItem[];
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, RouterLinkActive],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
})
export class Sidebar {
  private elementRef = inject(ElementRef);
  private auth = inject(Auth);

  @Input() collapsed = false;
  @Output() collapsedChange = new EventEmitter<boolean>();

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (window.innerWidth <= 768 && !this.collapsed) {
      const clickedInside = this.elementRef.nativeElement.contains(event.target);
      const toggleBtn = (event.target as HTMLElement).closest('.toggle-btn');

      if (!clickedInside && !toggleBtn) {
        this.collapsed = true;
        this.collapsedChange.emit(this.collapsed);
      }
    }
  }

  private allGroups: NavGroup[] = [
    {
      label: null,
      items: [
        { label: 'Dashboard', route: '/dashboard', icon: 'dashboard', roles: ['admin', 'kasir'] },
      ],
    },
    {
      label: 'Master Data',
      items: [
        { label: 'Pelanggan', route: '/customers', icon: 'group' },
        { label: 'Kendaraan', route: '/vehicles', icon: 'two_wheeler' },
        { label: 'Sparepart', route: '/spareparts', icon: 'settings' },
        { label: 'Jasa Servis', route: '/services', icon: 'build' },
      ],
    },
    {
      label: 'Transaksi',
      items: [
        { label: 'Penjualan', route: '/sales', icon: 'point_of_sale' },
        { label: 'Servis', route: '/service-orders', icon: 'assignment' },
        { label: 'Monitoring', route: '/monitoring', icon: 'monitor' },
        { label: 'Pembayaran', route: '/payments', icon: 'payment', roles: ['admin', 'kasir'] },
      ],
    },
    {
      label: 'Inventori',
      items: [
        { label: 'Stok', route: '/stock', icon: 'inventory_2', roles: ['admin'] },
      ],
    },
    {
      label: 'Laporan',
      items: [
        { label: 'Laporan', route: '/reports', icon: 'bar_chart', roles: ['admin'] },
      ],
    },
    {
      label: 'Admin',
      items: [
        { label: 'Pengguna', route: '/users', icon: 'admin_panel_settings', roles: ['admin'] },
      ],
    },
  ];

  // Dihitung sekali saat komponen dibuat agar tidak memicu infinite change detection loop
  groups: NavGroup[] = this.buildGroups();

  private buildGroups(): NavGroup[] {
    const currentRole = this.auth.getUser()?.role?.toLowerCase() ?? '';

    return this.allGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => !item.roles || item.roles.includes(currentRole)),
      }))
      .filter((group) => group.items.length > 0);
  }
}