import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { formatDate } from '@angular/common';
import { Observable, forkJoin, map, of, switchMap, tap } from 'rxjs';
import {
  User,
  UserFormValue,
  UserRole,
  UserStatus,
} from '../../features/users/user.model';
import { API_BASE_URL } from '../config/api';
import { ApiResponse, PagedResponse, apiErrorMessage } from '../utils/api';

const USERS_URL = `${API_BASE_URL}/users`;
const PAGE_LIMIT = 100; // batas maksimum per request di backend

// Bentuk data pengguna dari backend. Respons login memakai camelCase (lastLogin),
// jadi kedua penulisan diterima untuk jaga-jaga.
interface UserApi {
  id: number;
  name: string;
  username: string;
  email: string;
  role: string;
  status: string;
  lastLogin?: string | null;
  last_login?: string | null;
}

// ASUMSI: backend memakai teks 'aktif' / 'nonaktif' untuk status.
// Jika hasil GET /users memakai nilai lain, ubah di dua tempat ini saja.
const STATUS_TO_API: Record<UserStatus, string> = {
  aktif: 'aktif',
  nonaktif: 'nonaktif',
};

function fromApiStatus(status: string): UserStatus {
  const value = (status ?? '').toLowerCase();
  return value === 'aktif' || value === 'active' ? 'aktif' : 'nonaktif';
}

function toUser(api: UserApi): User {
  const lastLogin = api.lastLogin ?? api.last_login ?? null;
  return {
    id: api.id,
    name: api.name,
    username: api.username,
    email: api.email ?? '',
    role: api.role as UserRole,
    status: fromApiStatus(api.status),
    lastLogin: lastLogin ? formatDate(lastLogin, 'd MMM y HH:mm', 'id') : 'Belum pernah',
  };
}

// Sumber data pengguna (halaman Pengguna). Data dimuat dari API saat store
// pertama kali dipakai, lalu dijaga sinkron lewat add/update/setStatus.
// Backend tidak menyediakan hapus pengguna; gunakan setStatus untuk menonaktifkan.
@Injectable({
  providedIn: 'root',
})
export class UserStore {
  private http = inject(HttpClient);

  users: User[] = [];
  loading = false;
  loadError: string | null = null;

  constructor() {
    this.load();
  }

  getById(id: number): User | undefined {
    return this.users.find((user) => user.id === id);
  }

  isUsernameTaken(username: string, exceptId?: number): boolean {
    const value = username.trim().toLowerCase();
    return this.users.some(
      (user) => user.username.toLowerCase() === value && user.id !== exceptId,
    );
  }

  /** Mengembalikan true jika user ini admin aktif terakhir. */
  isLastActiveAdmin(id: number): boolean {
    const admins = this.users.filter((u) => u.role === 'admin' && u.status === 'aktif');
    return admins.length === 1 && admins[0].id === id;
  }

  // Muat ulang semua pengguna dari server (juga dipakai untuk "coba lagi").
  load(): void {
    this.loading = true;
    this.loadError = null;

    this.fetchAll().subscribe({
      next: (list) => {
        this.users = list.map(toUser);
        this.loading = false;
      },
      error: (err) => {
        this.loadError = apiErrorMessage(err, 'Gagal memuat data pengguna.');
        this.loading = false;
      },
    });
  }

  // POST /users, lalu PATCH status jika status di form bukan "aktif"
  // (CreateUserRequest tidak punya field status).
  add(value: UserFormValue): Observable<User> {
    return this.http
      .post<ApiResponse<UserApi>>(USERS_URL, {
        name: value.name,
        username: value.username,
        email: value.email,
        password: value.password ?? '',
        role: value.role,
      })
      .pipe(
        map((res) => toUser(res.data)),
        tap((user) => {
          this.users = [user, ...this.users];
        }),
        switchMap((user) =>
          user.status === value.status
            ? of(user)
            : this.setStatus(user.id, value.status).pipe(
                map(() => this.getById(user.id) ?? user),
              ),
        ),
      );
  }

  // PUT /users/:id (username tidak ikut dikirim), lalu PATCH password jika diisi.
  update(id: number, value: UserFormValue): Observable<User> {
    return this.http
      .put<ApiResponse<UserApi>>(`${USERS_URL}/${id}`, {
        name: value.name,
        email: value.email,
        role: value.role,
        status: STATUS_TO_API[value.status],
      })
      .pipe(
        map((res) => toUser(res.data)),
        tap((user) => {
          this.users = this.users.map((u) => (u.id === id ? user : u));
        }),
        switchMap((user) =>
          value.password
            ? this.resetPassword(id, value.password).pipe(map(() => user))
            : of(user),
        ),
      );
  }

  // PATCH /users/:id/status
  setStatus(id: number, status: UserStatus): Observable<void> {
    return this.http
      .patch<ApiResponse<unknown>>(`${USERS_URL}/${id}/status`, {
        status: STATUS_TO_API[status],
      })
      .pipe(
        tap(() => {
          this.users = this.users.map((u) => (u.id === id ? { ...u, status } : u));
        }),
        map(() => undefined),
      );
  }

  // PATCH /users/:id/password (admin mengatur ulang password pengguna lain).
  resetPassword(id: number, password: string): Observable<void> {
    return this.http
      .patch<ApiResponse<unknown>>(`${USERS_URL}/${id}/password`, { password })
      .pipe(map(() => undefined));
  }

  private fetchAll(): Observable<UserApi[]> {
    const fetchPage = (page: number) =>
      this.http.get<PagedResponse<UserApi>>(USERS_URL, {
        params: { page, limit: PAGE_LIMIT },
      });

    return fetchPage(1).pipe(
      switchMap((first) => {
        const totalPages = first.meta?.total_pages ?? 1;
        if (totalPages <= 1) {
          return of(first.data);
        }
        const rest = Array.from({ length: totalPages - 1 }, (_, i) => fetchPage(i + 2));
        return forkJoin(rest).pipe(
          map((pages) => [first.data, ...pages.map((p) => p.data)].flat()),
        );
      }),
    );
  }
}