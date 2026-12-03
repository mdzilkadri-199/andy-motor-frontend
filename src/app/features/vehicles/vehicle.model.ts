export interface Vehicle {
  id: number;
  customerId: number;
  plateNumber: string;
  brand: string;
  type: string;
  year: number;
  mileage: number;
  color?: string;
}

export interface VehicleFormValue {
  customerId: number;
  plateNumber: string;
  brand: string;
  type: string;
  year: number;
  mileage: number;
}