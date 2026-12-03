import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PageHeader } from '../../shared/page-header/page-header';
import { Modal } from '../../shared/modal/modal';
import { Toast } from '../../shared/toast/toast';
import { UserStore } from '../../core/services/user-store';
import { apiErrorMessage } from '../../core/utils/api';
import { UserForm } from './user-form/user-form';
import { User, UserFormValue, UserRole } from './user.model';

const PAGE_SIZE = 5;

@Component({
  selector: 'app-users',
  imports: [CommonModule, FormsModule, PageHeader, Modal, Toast, UserForm],
  templateUrl: './users.html',
  styleUrl: './users.css',
})
export class Users {
  searchTerm = '';
  roleFilter: UserRole | '' = '';
  currentPage = 1;
  pageSize = PAGE_SIZE;

  isFormOpen = false;
  editingUser: User | null = null;
  saving = false;
  togglingStatus = false;

  toastMessage: string | null = null;

  constructor(private userStore: UserStore) {}

  get users(): User[] {
    return this.userStore.users;
  }

  get loading(): boolean {
    return this.userStore.loading;
  }

  get loadError(): string | null {
    return this.userStore.loadError;
  }

  reload(): void {
    this.userStore.load();
  }

  get filteredUsers(): User[] {
    const term = this.searchTerm.trim().toLowerCase();
    return this.users.filter((user) => {
      const matchRole = !this.roleFilter || user.role === this.roleFilter;
      const matchTerm =
        !term ||
        user.name.toLowerCase().includes(term) ||
        user.username.toLowerCase().includes(term);
      return matchRole && matchTerm;
    });
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredUsers.length / this.pageSize));
  }

  get pagedUsers(): User[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredUsers.slice(start, start + this.pageSize);
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  onFilterChange(): void {
    this.currentPage = 1;
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) {
      return;
    }
    this.currentPage = page;
  }

  openAddForm(): void {
    this.editingUser = null;
    this.isFormOpen = true;
  }

  openEditForm(user: User): void {
    this.editingUser = user;
    this.isFormOpen = true;
  }

  closeForm(): void {
    this.isFormOpen = false;
    this.editingUser = null;
  }

  onFormSave(value: UserFormValue): void {
    if (this.saving) {
      return;
    }
    this.saving = true;

    const editing = this.editingUser;
    const request$ = editing
      ? this.userStore.update(editing.id, value)
      : this.userStore.add(value);

    request$.subscribe({
      next: () => {
        this.saving = false;
        this.toastMessage = editing
          ? 'Data pengguna berhasil diperbarui.'
          : 'Pengguna berhasil ditambahkan.';
        this.closeForm();
      },
      error: (err) => {
        // Form tetap terbuka supaya isian tidak hilang dan bisa diperbaiki.
        this.saving = false;
        this.toastMessage = `Gagal menyimpan: ${apiErrorMessage(err)}`;
      },
    });
  }

  toggleStatus(user: User): void {
    if (this.togglingStatus) {
      return;
    }
    if (user.status === 'aktif' && this.userStore.isLastActiveAdmin(user.id)) {
      this.toastMessage = 'Admin aktif terakhir tidak dapat dinonaktifkan.';
      return;
    }

    const nextStatus = user.status === 'aktif' ? 'nonaktif' : 'aktif';
    this.togglingStatus = true;

    this.userStore.setStatus(user.id, nextStatus).subscribe({
      next: () => {
        this.togglingStatus = false;
        this.toastMessage =
          nextStatus === 'nonaktif'
            ? 'Pengguna berhasil dinonaktifkan.'
            : 'Pengguna berhasil diaktifkan.';
      },
      error: (err) => {
        this.togglingStatus = false;
        this.toastMessage = `Gagal mengubah status: ${apiErrorMessage(err)}`;
      },
    });
  }
}