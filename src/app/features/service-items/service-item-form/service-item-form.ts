import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ServiceItem, ServiceItemFormValue } from '../service-item.model';

// Kode tidak lagi diisi pengguna, tetapi backend masih mewajibkannya.
function generateCode(): string {
  return `SRV-${Date.now().toString(36).toUpperCase()}`;
}

@Component({
  selector: 'app-service-item-form',
  imports: [CommonModule, FormsModule],
  templateUrl: './service-item-form.html',
  styleUrl: './service-item-form.css',
})
export class ServiceItemForm implements OnChanges {
  @Input() serviceItem: ServiceItem | null = null;
  // Dipertahankan agar binding di komponen induk tidak berubah.
  @Input() serviceItems: ServiceItem[] = [];
  @Output() save = new EventEmitter<ServiceItemFormValue>();
  @Output() cancel = new EventEmitter<void>();

  name = '';
  estimatedMinutes: number | null = null;
  price: number | null = null;
  active = true;

  nameTouched = false;
  estimatedMinutesTouched = false;
  priceTouched = false;

  get isEditing(): boolean {
    return this.serviceItem !== null;
  }

  get nameError(): string | null {
    if (!this.nameTouched) {
      return null;
    }
    if (!this.name.trim()) {
      return 'Nama jasa wajib diisi.';
    }
    if (this.name.trim().length < 3) {
      return 'Nama jasa minimal 3 karakter.';
    }
    return null;
  }

  get estimatedMinutesError(): string | null {
    if (!this.estimatedMinutesTouched) {
      return null;
    }
    const value = this.estimatedMinutes;
    if (value === null || Number.isNaN(value)) {
      return 'Estimasi waktu wajib diisi.';
    }
    if (value <= 0) {
      return 'Estimasi waktu harus lebih dari 0.';
    }
    if (!Number.isInteger(value)) {
      return 'Estimasi waktu harus berupa bilangan bulat.';
    }
    return null;
  }

  get priceError(): string | null {
    if (!this.priceTouched) {
      return null;
    }
    const value = this.price;
    if (value === null || Number.isNaN(value)) {
      return 'Harga wajib diisi.';
    }
    if (value < 0) {
      return 'Harga tidak boleh negatif.';
    }
    if (!Number.isInteger(value)) {
      return 'Harga harus berupa bilangan bulat.';
    }
    return null;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['serviceItem']) {
      this.name = this.serviceItem?.name ?? '';
      this.estimatedMinutes = this.serviceItem?.estimatedMinutes ?? null;
      this.price = this.serviceItem?.price ?? null;
      this.active = this.serviceItem?.active ?? true;

      this.nameTouched = false;
      this.estimatedMinutesTouched = false;
      this.priceTouched = false;
    }
  }

  onSubmit(): void {
    this.nameTouched = true;
    this.estimatedMinutesTouched = true;
    this.priceTouched = true;

    if (this.nameError || this.estimatedMinutesError || this.priceError) {
      return;
    }

    this.save.emit({
      code: this.serviceItem?.code ?? generateCode(),
      name: this.name.trim(),
      // Kategori tidak dipakai di UI; jasa lama mempertahankan nilainya.
      category: this.serviceItem?.category ?? '',
      estimatedMinutes: this.estimatedMinutes as number,
      price: this.price as number,
      active: this.active,
    });
  }
}