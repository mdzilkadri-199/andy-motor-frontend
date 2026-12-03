import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Auth } from '../../../core/services/auth';

@Component({
  selector: 'app-login',
  imports: [CommonModule, FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  username = '';
  password = '';
  errorMessage = '';
  loading = false;

  constructor(
    private auth: Auth,
    private router: Router,
  ) {}

  onSubmit(): void {
    if (this.loading) {
      return;
    }

    this.errorMessage = '';

    if (!this.username.trim()) {
      this.errorMessage = 'Username wajib diisi';
      return;
    }

    if (!this.password) {
      this.errorMessage = 'Password wajib diisi';
      return;
    }

    if (this.password.length < 6) {
      this.errorMessage = 'Password minimal 6 karakter';
      return;
    }

    this.loading = true;

    this.auth.login(this.username.trim(), this.password).subscribe({
      next: () => {
        this.loading = false;
        this.router.navigate(['/dashboard']);
      },
      error: (err: HttpErrorResponse) => {
        this.loading = false;
        this.errorMessage = this.toErrorMessage(err);
      },
    });
  }

  private toErrorMessage(err: HttpErrorResponse): string {
    if (err.status === 0) {
      return 'Tidak dapat terhubung ke server. Pastikan backend berjalan.';
    }
    if (err.status === 401) {
      return 'Username atau password salah.';
    }
    if (typeof err.error?.message === 'string' && err.error.message) {
      return err.error.message;
    }
    return 'Terjadi kesalahan. Coba lagi.';
  }
}