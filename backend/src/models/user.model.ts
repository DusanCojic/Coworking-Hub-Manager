export enum UserRole {
  MEMBER = 'member',
  MANAGER = 'manager',
  ADMIN = 'admin'
}

export interface User {
  _id?: string;
  username: string;
  password: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  profilePicture: string;
  role: UserRole;
  status: 'pending' | 'active' | 'rejected';
  
  companyName?: string;
  companyAddress?: string;
  companyId?: string; 
  pib?: string;
}