import { HttpErrorResponse } from '@angular/common/http';

// Bentuk respons standar backend: { success, message, data }
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface PageMeta {
  page: number;
  limit: number;
  total_items: number;
  total_pages: number;
}

// Respons daftar berhalaman: { success, message, data: [...], meta }
export interface PagedResponse<T> extends ApiResponse<T[]> {
  meta: PageMeta;
}

// Mengubah error HTTP menjadi pesan yang bisa ditampilkan ke pengguna.
export function apiErrorMessage(err: unknown, fallback = 'Terjadi kesalahan. Coba lagi.'): string {
  if (!(err instanceof HttpErrorResponse)) {
    return fallback;
  }
  if (err.status === 0) {
    return 'Tidak dapat terhubung ke server. Pastikan backend berjalan.';
  }

  const body = err.error;
  const details =
    body && typeof body.errors === 'object' && body.errors !== null
      ? Object.values(body.errors).filter((v): v is string => typeof v === 'string')
      : [];
  if (details.length > 0) {
    return details.join(' ');
  }
  if (typeof body?.message === 'string' && body.message) {
    return body.message;
  }
  return fallback;
}