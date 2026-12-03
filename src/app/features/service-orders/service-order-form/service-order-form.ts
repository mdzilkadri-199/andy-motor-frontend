import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RupiahPipe } from '../../../shared/pipes/rupiah-pipe';
import { CustomerStore } from '../../../core/services/customer-store';
import { VehicleStore } from '../../../core/services/vehicle-store';
import { ServiceItemStore } from '../../../core/services/service-item-store';
import { SparepartStore } from '../../../core/services/sparepart-store';
import { Vehicle } from '../../vehicles/vehicle.model';
import { ServiceItem } from '../../service-items/service-item.model';
import { Sparepart } from '../../spareparts/sparepart.model';
import { PartLine, ServiceOrderFormValue } from '../service-order.model';

interface PartDetail {
  sparepart: Sparepart;
  quantity: number;
  subtotal: number;
}

@Component({
  selector: 'app-service-order-form',
  imports: [FormsModule, RupiahPipe],
  templateUrl: './service-order-form.html',
  styleUrl: './service-order-form.css',
})
export class ServiceOrderForm {
  private customerStore = inject(CustomerStore);
  private vehicleStore = inject(VehicleStore);
  private serviceItemStore = inject(ServiceItemStore);
  private sparepartStore = inject(SparepartStore);

  // Pesan error dari proses penyimpanan (mis. stok berubah), ditampilkan di form.
  @Input() errorMessage = '';

  @Output() saved = new EventEmitter<ServiceOrderFormValue>();
  @Output() cancelled = new EventEmitter<void>();

  customerId: number | null = null;
  vehicleId: number | null = null;
  complaint = '';
  selectedServiceIds: number[] = [];
  partLines: PartLine[] = [];

  partToAddId: number | null = null;
  partToAddQty = 1;
  partMessage = '';

  submitted = false;

  // ---------- Pelanggan & kendaraan ----------
  get customers() {
    return this.customerStore.customers;
  }

  get customerVehicles(): Vehicle[] {
    return this.customerId === null ? [] : this.vehicleStore.getByCustomer(this.customerId);
  }

  onCustomerChange(): void {
    const vehicles = this.customerVehicles;
    this.vehicleId = vehicles.length === 1 ? vehicles[0].id : null;
  }

  // ---------- Jasa servis ----------
  get serviceOptions(): ServiceItem[] {
    return this.serviceItemStore.activeItems;
  }

  isServiceSelected(id: number): boolean {
    return this.selectedServiceIds.includes(id);
  }

  toggleService(id: number, checked: boolean): void {
    if (checked) {
      if (!this.selectedServiceIds.includes(id)) {
        this.selectedServiceIds = [...this.selectedServiceIds, id];
      }
    } else {
      this.selectedServiceIds = this.selectedServiceIds.filter((x) => x !== id);
    }
  }

  get serviceTotal(): number {
    return this.serviceOptions
      .filter((item) => this.selectedServiceIds.includes(item.id))
      .reduce((sum, item) => sum + item.price, 0);
  }

  // ---------- Sparepart ----------
  get availableSpareparts(): Sparepart[] {
    return this.sparepartStore.all.filter((item) => item.stock > 0);
  }

  get partDetails(): PartDetail[] {
    const details: PartDetail[] = [];
    for (const line of this.partLines) {
      const sparepart = this.sparepartStore.getById(line.sparepartId);
      if (sparepart) {
        details.push({
          sparepart,
          quantity: line.quantity,
          subtotal: sparepart.sellingPrice * line.quantity,
        });
      }
    }
    return details;
  }

  get partsTotal(): number {
    return this.partDetails.reduce((sum, d) => sum + d.subtotal, 0);
  }

  get total(): number {
    return this.serviceTotal + this.partsTotal;
  }

  addPart(): void {
    this.partMessage = '';
    if (this.partToAddId === null) {
      this.partMessage = 'Pilih sparepart terlebih dahulu.';
      return;
    }
    const sparepart = this.sparepartStore.getById(this.partToAddId);
    if (!sparepart) {
      return;
    }
    const qty = Math.floor(Number(this.partToAddQty));
    if (!Number.isFinite(qty) || qty < 1) {
      this.partMessage = 'Jumlah minimal 1.';
      return;
    }
    const existing = this.partLines.find((l) => l.sparepartId === sparepart.id);
    const newQty = (existing?.quantity ?? 0) + qty;
    if (newQty > sparepart.stock) {
      this.partMessage = `Stok ${sparepart.name} hanya ${sparepart.stock}.`;
      return;
    }
    this.partLines = existing
      ? this.partLines.map((l) =>
          l.sparepartId === sparepart.id ? { ...l, quantity: newQty } : l,
        )
      : [...this.partLines, { sparepartId: sparepart.id, quantity: qty }];
    this.partToAddId = null;
    this.partToAddQty = 1;
  }

  onPartQuantityChange(detail: PartDetail, input: HTMLInputElement): void {
    this.partMessage = '';
    let quantity = Math.floor(Number(input.value));
    if (!Number.isFinite(quantity) || quantity < 1) {
      quantity = 1;
    }
    if (quantity > detail.sparepart.stock) {
      quantity = detail.sparepart.stock;
      this.partMessage = `Stok ${detail.sparepart.name} hanya ${detail.sparepart.stock}.`;
    }
    input.value = String(quantity);
    this.partLines = this.partLines.map((l) =>
      l.sparepartId === detail.sparepart.id ? { ...l, quantity } : l,
    );
  }

  removePart(detail: PartDetail): void {
    this.partMessage = '';
    this.partLines = this.partLines.filter((l) => l.sparepartId !== detail.sparepart.id);
  }

  // ---------- Validasi & simpan ----------
  get errors() {
    return {
      customer: this.customerId === null ? 'Pelanggan wajib dipilih.' : '',
      vehicle:
        this.customerId !== null && this.vehicleId === null
          ? 'Kendaraan wajib dipilih.'
          : this.customerId === null
            ? 'Pilih pelanggan terlebih dahulu.'
            : '',
      complaint:
        this.complaint.trim().length === 0
          ? 'Keluhan wajib diisi.'
          : this.complaint.trim().length < 3
            ? 'Keluhan minimal 3 karakter.'
            : '',
      services: this.selectedServiceIds.length === 0 ? 'Pilih minimal satu jasa servis.' : '',
    };
  }

  get hasErrors(): boolean {
    const e = this.errors;
    return !!(e.customer || e.vehicle || e.complaint || e.services);
  }

  submit(): void {
    this.submitted = true;
    if (this.hasErrors || this.customerId === null || this.vehicleId === null) {
      return;
    }
    this.saved.emit({
      customerId: this.customerId,
      vehicleId: this.vehicleId,
      complaint: this.complaint.trim(),
      serviceItemIds: [...this.selectedServiceIds],
      parts: this.partLines.map((l) => ({ ...l })),
    });
  }

  cancel(): void {
    this.cancelled.emit();
  }
}