import { Component, Input, Output, EventEmitter, HostListener, ElementRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterLinkActive } from '@angular/router';

interface NavItem {
  label: string;
  route?: string;
  icon?: string;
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

  @Input() collapsed = false;
  @Output() collapsedChange = new EventEmitter<boolean>(); // Mendukung two-way binding jika diperlukan

  // Deteksi klik di luar sidebar khusus untuk layar mobile
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    // Jalankan hanya jika layar berada di mode mobile (<= 768px) dan sidebar sedang terbuka (!collapsed)
    if (window.innerWidth <= 768 && !this.collapsed) {
      const clickedInside = this.elementRef.nativeElement.contains(event.target);
      
      // Cek juga apakah yang diklik adalah tombol toggle di topbar (opsional, sesuaikan class tombol toggle Anda)
      const toggleBtn = (event.target as HTMLElement).closest('.toggle-btn');

      if (!clickedInside && !toggleBtn) {
        this.collapsed = true;
        this.collapsedChange.emit(this.collapsed);
      }
    }
  }

  // ... data groups & lainnya tetap sama ...
  groups: NavGroup[] = [
    { 
      label: null, 
      items: [{ label: 'Dashboard', route: '/dashboard', icon: 'dashboard' }] 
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
        { label: 'Pembayaran', route: '/payments', icon: 'payment' },
      ],
    },
    { 
      label: 'Inventori', 
      items: [{ label: 'Stok', route: '/stock', icon: 'inventory_2' }] 
    },
    { 
      label: 'Laporan', 
      items: [{ label: 'Laporan', route: '/reports', icon: 'bar_chart' }] 
    },
    { 
      label: 'Admin', 
      items: [{ label: 'Pengguna', route: '/users', icon: 'admin_panel_settings' }] 
    },
  ];
}