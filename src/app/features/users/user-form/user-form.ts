import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UserStore } from '../../../core/services/user-store';
import { User, UserFormValue, UserRole, UserStatus } from '../user.model';

@Component({
  selector: 'app-user-form',
  imports: [CommonModule, FormsModule],
  templateUrl: './user-form.html',
  styleUrl: './user-form.css',
})
export class UserForm implements OnChanges {
  @Input() user: User | null = null;
  @Output() save = new EventEmitter<UserFormValue>();
  @Output() cancel = new EventEmitter<void>();

  name = '';
  username = '';
  email = '';
  role: UserRole = 'kasir';
  status: UserStatus = 'aktif';
  password = '';

  nameTouched = false;
  usernameTouched = false;
  emailTouched = false;
  passwordTouched = false;

  constructor(private userStore: UserStore) {}

  get isEdit(): boolean {
    return this.user !== null;
  }

  get nameError(): string | null {
    if (!this.nameTouched) {
      return null;
    }
    if (!this.name.trim()) {
      return 'Nama wajib diisi.';
    }
    if (this.name.trim().length < 3) {
      return 'Nama minimal 3 karakter.';
    }
    return null;
  }

  get usernameError(): string | null {
    if (!this.usernameTouched) {
      return null;
    }
    const value = this.username.trim();
    if (!value) {
      return 'Username wajib diisi.';
    }
    if (!/^[a-zA-Z0-9_.]{3,20}$/.test(value)) {
      return 'Username 3-20 karakter: huruf, angka, titik, atau underscore.';
    }
    if (this.userStore.isUsernameTaken(value, this.user?.id)) {
      return 'Username sudah digunakan.';
    }
    return null;
  }

  get emailError(): string | null {
    if (!this.emailTouched) {
      return null;
    }
    if (!this.email.trim()) {
      return 'Email wajib diisi.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email.trim())) {
      return 'Format email tidak valid.';
    }
    return null;
  }

  get passwordError(): string | null {
    if (!this.passwordTouched) {
      return null;
    }
    // Saat edit, password boleh kosong (berarti tidak diubah).
    if (this.isEdit && !this.password) {
      return null;
    }
    if (!this.password) {
      return 'Password wajib diisi.';
    }
    if (this.password.length < 6) {
      return 'Password minimal 6 karakter.';
    }
    return null;
  }

  get roleStatusError(): string | null {
    if (
      this.user &&
      this.userStore.isLastActiveAdmin(this.user.id) &&
      (this.role !== 'admin' || this.status !== 'aktif')
    ) {
      return 'Admin aktif terakhir harus tetap berstatus admin dan aktif.';
    }
    return null;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['user']) {
      this.name = this.user?.name ?? '';
      this.username = this.user?.username ?? '';
      this.email = this.user?.email ?? '';
      this.role = this.user?.role ?? 'kasir';
      this.status = this.user?.status ?? 'aktif';
      this.password = '';
      this.nameTouched = false;
      this.usernameTouched = false;
      this.emailTouched = false;
      this.passwordTouched = false;
    }
  }

  onSubmit(): void {
    this.nameTouched = true;
    this.usernameTouched = true;
    this.emailTouched = true;
    this.passwordTouched = true;

    if (
      this.nameError ||
      this.usernameError ||
      this.emailError ||
      this.passwordError ||
      this.roleStatusError
    ) {
      return;
    }

    this.save.emit({
      name: this.name.trim(),
      username: this.username.trim(),
      email: this.email.trim(),
      role: this.role,
      status: this.status,
      password: this.password || undefined,
    });
  }
}