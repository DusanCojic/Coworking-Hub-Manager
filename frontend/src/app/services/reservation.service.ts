import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ReservationService {
  private readonly apiUrl = 'http://localhost:4000/api/reservations';

  constructor(private http: HttpClient) {}

  getMemberReservations(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/member`);
  }

  cancelReservation(id: string): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(`${this.apiUrl}/cancel/${id}`, {});
  }
}
