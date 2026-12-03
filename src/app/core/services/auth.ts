import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { API_BASE_URL } from '../config/api';

const STORAGE_KEY = 'andy-motor-session';

export interface AuthUser {
  id: number;
  name: string;
  username: string;
  email: string;
  role: string;
  status: string;
  lastLogin: string | null;
}

interface LoginData {
  token: string;
  tokenType: string;
  expiresAt: string;
  user: AuthUser;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

interface Session {
  token: string;
  expiresAt: string;
  user: AuthUser;
}

@Injectable({
  providedIn: 'root',
})
export class Auth {
  private http = inject(HttpClient);

  isLoggedIn(): boolean {
    return this.getValidSession() !== null;
  }

  getToken(): string | null {
    return this.getValidSession()?.token ?? null;
  }

  getUser(): AuthUser | null {
    return this.getValidSession()?.user ?? null;
  }

  login(username: string, password: string): Observable<void> {
    return this.http
      .post<ApiResponse<LoginData>>(`${API_BASE_URL}/auth/login`, { username, password })
      .pipe(
        tap((res) => {
          const session: Session = {
            token: res.data.token,
            expiresAt: res.data.expiresAt,
            user: res.data.user,
          };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
        }),
        map(() => undefined),
      );
  }

  logout(): void {
    localStorage.removeItem(STORAGE_KEY);
  }

  // POST /auth/change-password (semua role yang sudah login).
  changePassword(oldPassword: string, newPassword: string): Observable<void> {
    return this.http
      .post<ApiResponse<null>>(`${API_BASE_URL}/auth/change-password`, {
        old_password: oldPassword,
        new_password: newPassword,
      })
      .pipe(map(() => undefined));
  }

  // Mengembalikan sesi hanya jika ada dan belum kedaluwarsa; sesi rusak/kedaluwarsa dibersihkan.
  private getValidSession(): Session | null {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }

    try {
      const session = JSON.parse(raw) as Session;
      const expiresAt = Date.parse(session.expiresAt);
      if (!session.token || Number.isNaN(expiresAt) || expiresAt <= Date.now()) {
        this.logout();
        return null;
      }
      return session;
    } catch {
      this.logout();
      return null;
    }
  }
}