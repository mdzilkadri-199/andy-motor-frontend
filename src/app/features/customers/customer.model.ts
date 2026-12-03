export interface Customer {
  id: number;
  name: string;
  phone: string;
  address: string;
  email?: string;
  vehicleCount: number;
  registeredAt: string;
}

export interface CustomerFormValue {
  name: string;
  phone: string;
  address: string;
}