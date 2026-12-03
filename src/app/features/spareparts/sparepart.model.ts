export const SPAREPART_CATEGORIES = [
  'Oli',
  'Mesin',
  'Rem',
  'CVT',
  'Kelistrikan',
  'Ban',
  'Aksesoris',
] as const;

export type SparepartCategory = (typeof SPAREPART_CATEGORIES)[number];

export type SparepartStockStatus = 'Tersedia' | 'Menipis' | 'Habis';

export interface Sparepart {
  id: number;
  code: string;
  name: string;
  category: SparepartCategory;
  purchasePrice: number;
  sellingPrice: number;
  stock: number;
  minimumStock: number;
}

export interface SparepartFormValue {
  code: string;
  name: string;
  category: SparepartCategory;
  purchasePrice: number;
  sellingPrice: number;
  stock: number;
  minimumStock: number;
}

// Status dihitung dari stok, tidak disimpan sebagai data terpisah.
export function getStockStatus(
  sparepart: Pick<Sparepart, 'stock' | 'minimumStock'>,
): SparepartStockStatus {
  if (sparepart.stock === 0) {
    return 'Habis';
  }
  if (sparepart.stock <= sparepart.minimumStock) {
    return 'Menipis';
  }
  return 'Tersedia';
}