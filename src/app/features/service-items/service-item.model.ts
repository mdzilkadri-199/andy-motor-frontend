// Dipakai halaman daftar untuk filter; kategori tidak lagi wajib di form.
export const SERVICE_CATEGORIES = [
  'Servis Berkala',
  'Mesin',
  'CVT',
  'Rem',
  'Kelistrikan',
  'Ganti Oli',
  'Ban',
] as const;

export type ServiceCategory = string;

export interface ServiceItem {
  id: number;
  code: string;
  name: string;
  category: ServiceCategory;
  estimatedMinutes: number;
  price: number;
  active: boolean;
}

export type ServiceItemFormValue = Omit<ServiceItem, 'id'>;