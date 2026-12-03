import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PageHeader } from '../../shared/page-header/page-header';
import { Modal } from '../../shared/modal/modal';
import { ConfirmDialog } from '../../shared/confirm-dialog/confirm-dialog';
import { Toast } from '../../shared/toast/toast';
import { CustomerStore } from '../../core/services/customer-store';
import { VehicleStore } from '../../core/services/vehicle-store';
import { apiErrorMessage } from '../../core/utils/api';
import { VehicleForm } from './vehicle-form/vehicle-form';
import { Vehicle, VehicleFormValue } from './vehicle.model';

const PAGE_SIZE = 5;

@Component({
  selector: 'app-vehicles',
  imports: [CommonModule, FormsModule, PageHeader, Modal, ConfirmDialog, Toast, VehicleForm],
  templateUrl: './vehicles.html',
  styleUrl: './vehicles.css',
})
export class Vehicles {
  searchTerm = '';
  currentPage = 1;
  pageSize = PAGE_SIZE;

  isFormOpen = false;
  editingVehicle: Vehicle | null = null;
  saving = false;

  isDetailOpen = false;
  selectedVehicle: Vehicle | null = null;

  isConfirmOpen = false;
  vehicleToDelete: Vehicle | null = null;
  deleting = false;

  toastMessage: string | null = null;

  constructor(
    private customerStore: CustomerStore,
    private vehicleStore: VehicleStore,
  ) {}

  // Data berasal dari VehicleStore (dipakai bersama Transaksi Servis).
  get vehicles(): Vehicle[] {
    return this.vehicleStore.all;
  }

  get loading(): boolean {
    return this.vehicleStore.loading;
  }

  get loadError(): string | null {
    return this.vehicleStore.loadError;
  }

  get customers() {
    return this.customerStore.customers;
  }

  ownerName(customerId: number): string {
    return this.customerStore.getById(customerId)?.name ?? 'Tidak diketahui';
  }

  get filteredVehicles(): Vehicle[] {
    const term = this.searchTerm.trim().toLowerCase();
    if (!term) {
      return this.vehicles;
    }
    return this.vehicles.filter((vehicle) => {
      const owner = this.ownerName(vehicle.customerId).toLowerCase();
      return (
        vehicle.plateNumber.toLowerCase().includes(term) ||
        owner.includes(term) ||
        vehicle.brand.toLowerCase().includes(term) ||
        vehicle.type.toLowerCase().includes(term)
      );
    });
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredVehicles.length / this.pageSize));
  }

  get pagedVehicles(): Vehicle[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredVehicles.slice(start, start + this.pageSize);
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  reload(): void {
    this.vehicleStore.load();
  }

  onSearchChange(): void {
    this.currentPage = 1;
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) {
      return;
    }
    this.currentPage = page;
  }

  openAddForm(): void {
    this.editingVehicle = null;
    this.isFormOpen = true;
  }

  openEditForm(vehicle: Vehicle): void {
    this.editingVehicle = vehicle;
    this.isFormOpen = true;
  }

  closeForm(): void {
    this.isFormOpen = false;
    this.editingVehicle = null;
  }

  onFormSave(value: VehicleFormValue): void {
    if (this.saving) {
      return;
    }
    this.saving = true;

    const editing = this.editingVehicle;
    const request$ = editing
      ? this.vehicleStore.update(editing.id, value)
      : this.vehicleStore.add(value);

    request$.subscribe({
      next: () => {
        this.saving = false;
        this.toastMessage = editing
          ? 'Data kendaraan berhasil diperbarui.'
          : 'Kendaraan berhasil ditambahkan.';
        this.closeForm();
      },
      error: (err) => {
        // Form tetap terbuka supaya isian tidak hilang dan bisa diperbaiki.
        this.saving = false;
        this.toastMessage = `Gagal menyimpan: ${apiErrorMessage(err)}`;
      },
    });
  }

  openDetail(vehicle: Vehicle): void {
    this.selectedVehicle = vehicle;
    this.isDetailOpen = true;
  }

  closeDetail(): void {
    this.isDetailOpen = false;
    this.selectedVehicle = null;
  }

  askDelete(vehicle: Vehicle): void {
    this.vehicleToDelete = vehicle;
    this.isConfirmOpen = true;
  }

  cancelDelete(): void {
    this.isConfirmOpen = false;
    this.vehicleToDelete = null;
  }

  confirmDelete(): void {
    if (!this.vehicleToDelete || this.deleting) {
      return;
    }
    this.deleting = true;

    this.vehicleStore.remove(this.vehicleToDelete.id).subscribe({
      next: () => {
        this.deleting = false;
        this.toastMessage = 'Kendaraan berhasil dihapus.';
        this.isConfirmOpen = false;
        this.vehicleToDelete = null;

        if (this.currentPage > this.totalPages) {
          this.currentPage = this.totalPages;
        }
      },
      error: (err) => {
        this.deleting = false;
        this.toastMessage = `Gagal menghapus: ${apiErrorMessage(err)}`;
        this.isConfirmOpen = false;
        this.vehicleToDelete = null;
      },
    });
  }
}