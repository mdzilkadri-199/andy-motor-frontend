import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Customer } from '../../customers/customer.model';
import { Vehicle, VehicleFormValue } from '../vehicle.model';

const CURRENT_YEAR = new Date().getFullYear();

@Component({
  selector: 'app-vehicle-form',
  imports: [CommonModule, FormsModule],
  templateUrl: './vehicle-form.html',
  styleUrl: './vehicle-form.css',
})
export class VehicleForm implements OnChanges {
  @Input() vehicle: Vehicle | null = null;
  @Input() customers: Customer[] = [];
  @Output() save = new EventEmitter<VehicleFormValue>();
  @Output() cancel = new EventEmitter<void>();

  customerId: number | null = null;
  plateNumber = '';
  brand = '';
  type = '';
  year: number | null = null;
  mileage: number | null = null;

  customerTouched = false;
  brandTouched = false;
  typeTouched = false;
  yearTouched = false;
  mileageTouched = false;

  get customerError(): string | null {
    if (!this.customerTouched) {
      return null;
    }
    return this.customerId ? null : 'Pelanggan wajib dipilih.';
  }

  get brandError(): string | null {
    if (!this.brandTouched) {
      return null;
    }
    return this.brand.trim() ? null : 'Merk wajib diisi.';
  }

  get typeError(): string | null {
    if (!this.typeTouched) {
      return null;
    }
    return this.type.trim() ? null : 'Tipe wajib diisi.';
  }

  // Opsional: hanya divalidasi kalau diisi.
  get yearError(): string | null {
    if (!this.yearTouched || this.year === null || (this.year as unknown) === '') {
      return null;
    }
    if (Number.isNaN(this.year) || this.year < 1980 || this.year > CURRENT_YEAR + 1) {
      return 'Tahun tidak masuk akal.';
    }
    return null;
  }

  // Opsional: hanya divalidasi kalau diisi.
  get mileageError(): string | null {
    if (!this.mileageTouched || this.mileage === null || (this.mileage as unknown) === '') {
      return null;
    }
    if (Number.isNaN(this.mileage) || this.mileage < 0) {
      return 'Kilometer tidak boleh negatif.';
    }
    return null;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['vehicle']) {
      this.customerId = this.vehicle?.customerId ?? null;
      this.plateNumber = this.vehicle?.plateNumber ?? '';
      this.brand = this.vehicle?.brand ?? '';
      this.type = this.vehicle?.type ?? '';
      // 0 berarti belum diisi.
      this.year = this.vehicle?.year || null;
      this.mileage = this.vehicle?.mileage || null;

      this.customerTouched = false;
      this.brandTouched = false;
      this.typeTouched = false;
      this.yearTouched = false;
      this.mileageTouched = false;
    }
  }

  onSubmit(): void {
    this.customerTouched = true;
    this.brandTouched = true;
    this.typeTouched = true;
    this.yearTouched = true;
    this.mileageTouched = true;

    if (
      this.customerError ||
      this.brandError ||
      this.typeError ||
      this.yearError ||
      this.mileageError
    ) {
      return;
    }

    this.save.emit({
      customerId: this.customerId as number,
      plateNumber: this.plateNumber.trim(),
      brand: this.brand.trim(),
      type: this.type.trim(),
      year: this.year || 0,
      mileage: this.mileage || 0,
    });
  }
}