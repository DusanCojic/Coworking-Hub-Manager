import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

interface AdminUserUpdatePayload {
  username?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string;
  role?: 'member' | 'manager' | 'admin';
  status?: 'pending' | 'active' | 'rejected';
  companyName?: string;
  companyAddress?: string;
}

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly apiUrl = 'http://localhost:4000/api/users';
  private readonly adminApiUrl = 'http://localhost:4000/api/admin';

  constructor(private http: HttpClient) {}

  getProfile(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/profile`);
  }

  updateProfile(formData: FormData): Observable<{ message: string; user: any }> {
    return this.http.put<{ message: string; user: any }>(`${this.apiUrl}/update`, formData);
  }

  getAllUsersForAdmin(): Observable<any[]> {
    return this.http.get<any[]>(`${this.adminApiUrl}/users`);
  }

  updateUserByAdmin(userId: string, updateData: AdminUserUpdatePayload | FormData): Observable<{ message: string; user: any }> {
    return this.http.put<{ message: string; user: any }>(`${this.adminApiUrl}/users/${userId}`, updateData);
  }

  deleteUserByAdmin(userId: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.adminApiUrl}/users/${userId}`);
  }
}
