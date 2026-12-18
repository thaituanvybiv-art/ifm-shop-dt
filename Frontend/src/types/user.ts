export interface User {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  roles: string[];
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}
