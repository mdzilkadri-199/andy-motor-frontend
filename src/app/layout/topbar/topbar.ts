import { Component, EventEmitter, Output, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Auth } from '../../core/services/auth';
import { apiErrorMessage } from '../../core/utils/api';
import { Modal } from '../../shared/modal/modal';
import { Toast } from '../../shared/toast/toast';

const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  kasir: 'Kasir',
  mekanik: 'Mekanik',
};

const MIN_PASSWORD_LENGTH = 8;

@Component({
  selector: 'app-topbar',
  imports: [FormsModule, Modal, Toast],
  templateUrl: './topbar.html',
  styleUrl: './topbar.css',
})
export class Topbar {
  private auth = inject(Auth);

  @Output() toggleSidebar = new EventEmitter<void>();

  // ---------- Dropdown Profil ----------
  isDropdownOpen = false;

  // ---------- Pengguna ----------
  get userName(): string {
    const user = this.auth.getUser();
    return user?.name || user?.username || '';
  }

  get roleLabel(): string {
    const role = this.auth.getUser()?.role?.toLowerCase() ?? '';
    return ROLE_LABELS[role] ?? role;
  }

  // Reload penuh supaya semua store (providedIn: 'root') tidak membawa data akun sebelumnya.
  onLogout(): void {
    this.auth.logout();
    window.location.href = '/login';
  }

  // ---------- Ganti password ----------
  isPasswordOpen = false;
  oldPassword = '';
  newPassword = '';
  confirmPassword = '';
  submitted = false;
  saving = false;
  formError = '';
  toastMessage: string | null = null;

  get errors() {
    return {
      old: this.oldPassword ? '' : 'Password lama wajib diisi.',
      new:
        this.newPassword.length < MIN_PASSWORD_LENGTH
          ? `Password baru minimal ${MIN_PASSWORD_LENGTH} karakter.`
          : this.newPassword === this.oldPassword
            ? 'Password baru harus berbeda dari password lama.'
            : '',
      confirm: this.confirmPassword === this.newPassword ? '' : 'Konfirmasi password tidak sama.',
    };
  }

  get hasErrors(): boolean {
    const e = this.errors;
    return !!(e.old || e.new || e.confirm);
  }

  openPassword(): void {
    this.oldPassword = '';
    this.newPassword = '';
    this.confirmPassword = '';
    this.submitted = false;
    this.formError = '';
    this.isPasswordOpen = true;
  }

  closePassword(): void {
    this.isPasswordOpen = false;
    this.oldPassword = '';
    this.newPassword = '';
    this.confirmPassword = '';
    this.formError = '';
  }

  submitPassword(): void {
    this.submitted = true;
    if (this.hasErrors || this.saving) {
      return;
    }
    this.saving = true;
    this.formError = '';
    this.auth.changePassword(this.oldPassword, this.newPassword).subscribe({
      next: () => {
        this.saving = false;
        this.closePassword();
        this.toastMessage = 'Password berhasil diganti.';
      },
      error: (err) => {
        this.saving = false;
        this.formError = apiErrorMessage(err, 'Gagal mengganti password.');
      },
    });
  }
}