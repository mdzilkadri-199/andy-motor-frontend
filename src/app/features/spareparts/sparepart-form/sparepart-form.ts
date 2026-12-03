import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  SPAREPART_CATEGORIES,
  Sparepart,
  SparepartCategory,
  SparepartFormValue,
} from '../sparepart.model';

@Component({
  selector: 'app-sparepart-form',
  imports: [CommonModule, FormsModule],
  templateUrl: './sparepart-form.html',
  styleUrl: './sparepart-form.css',
})
export class SparepartForm implements OnChanges {
  @Input() sparepart: Sparepart | null = null;
  @Input() spareparts: Sparepart[] = [];
  @Input() serverError: string | null = null;
  @Input() saving = false;
  @Output() save = new EventEmitter<SparepartFormValue>();
  @Output() cancel = new EventEmitter<void>();

  categories = SPAREPART_CATEGORIES;

  code = '';
  name = '';
  category: SparepartCategory | null = null;
  purchasePrice: number | null = null;
  sellingPrice: number | null = null;
  stock: number | null = null;
  minimumStock: number | null = null;

  codeTouched = false;
  nameTouched = false;
  categoryTouched = false;
  purchasePriceTouched = false;
  sellingPriceTouched = false;
  stockTouched = false;
  minimumStockTouched = false;

  get isEditing(): boolean {
    return this.sparepart !== null;
  }

  private get isCodeTaken(): boolean {
    const code = this.code.trim().toLowerCase();
    return this.spareparts.some(
      (item) => item.code.toLowerCase() === code && item.id !== this.sparepart?.id,
    );
  }

  private numberError(value: number | null, label: string): string | null {
    if (value === null || Number.isNaN(value)) {
      return `${label} wajib diisi.`;
    }
    if (value < 0) {
      return `${label} tidak boleh negatif.`;
    }
    if (!Number.isInteger(value)) {
      return `${label} harus berupa bilangan bulat.`;
    }
    return null;
  }

  get codeError(): string | null {
    if (!this.codeTouched) {
      return null;
    }
    if (!this.code.trim()) {
      return 'Kode sparepart wajib diisi.';
    }
    if (this.isCodeTaken) {
      return 'Kode sparepart sudah digunakan.';
    }
    return null;
  }

  get nameError(): string | null {
    if (!this.nameTouched) {
      return null;
    }
    return this.name.trim() ? null : 'Nama sparepart wajib diisi.';
  }

  get categoryError(): string | null {
    if (!this.categoryTouched) {
      return null;
    }
    return this.category ? null : 'Kategori wajib dipilih.';
  }

  get purchasePriceError(): string | null {
    return this.purchasePriceTouched ? this.numberError(this.purchasePrice, 'Harga beli') : null;
  }

  get sellingPriceError(): string | null {
    return this.sellingPriceTouched ? this.numberError(this.sellingPrice, 'Harga jual') : null;
  }

  get stockError(): string | null {
    if (this.isEditing || !this.stockTouched) {
      return null;
    }
    return this.numberError(this.stock, 'Stok awal');
  }

  get minimumStockError(): string | null {
    return this.minimumStockTouched ? this.numberError(this.minimumStock, 'Minimum stok') : null;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['sparepart']) {
      this.code = this.sparepart?.code ?? '';
      this.name = this.sparepart?.name ?? '';
      this.category = this.sparepart?.category ?? null;
      this.purchasePrice = this.sparepart?.purchasePrice ?? null;
      this.sellingPrice = this.sparepart?.sellingPrice ?? null;
      this.stock = this.sparepart?.stock ?? null;
      this.minimumStock = this.sparepart?.minimumStock ?? null;

      this.codeTouched = false;
      this.nameTouched = false;
      this.categoryTouched = false;
      this.purchasePriceTouched = false;
      this.sellingPriceTouched = false;
      this.stockTouched = false;
      this.minimumStockTouched = false;
    }
  }

  onSubmit(): void {
    if (this.saving) {
      return;
    }

    this.codeTouched = true;
    this.nameTouched = true;
    this.categoryTouched = true;
    this.purchasePriceTouched = true;
    this.sellingPriceTouched = true;
    this.stockTouched = true;
    this.minimumStockTouched = true;

    if (
      this.codeError ||
      this.nameError ||
      this.categoryError ||
      this.purchasePriceError ||
      this.sellingPriceError ||
      this.stockError ||
      this.minimumStockError
    ) {
      return;
    }

    this.save.emit({
      code: this.code.trim(),
      name: this.name.trim(),
      category: this.category as SparepartCategory,
      purchasePrice: this.purchasePrice as number,
      sellingPrice: this.sellingPrice as number,
      stock: this.stock as number,
      minimumStock: this.minimumStock as number,
    });
  }
}