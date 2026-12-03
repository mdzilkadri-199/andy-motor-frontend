export type UserRole = 'admin' | 'kasir' | 'mekanik';
export type UserStatus = 'aktif' | 'nonaktif';

export interface User {
  id: number;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  lastLogin: string;
}

export interface UserFormValue {
  name: string;
  username: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  password?: string; // hanya simulasi di form, tidak disimpan
}