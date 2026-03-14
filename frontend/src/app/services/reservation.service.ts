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

  getManagedReservations(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/managed`);
  }

  cancelReservation(id: string): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(`${this.apiUrl}/cancel/${id}`, {});
  }

  updateAttendance(id: string, status: 'confirmed' | 'no_show'): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(`${this.apiUrl}/attendance/${id}`, { status });
  }

  moveReservation(
    id: string,
    body: { newStartTime: string; newEndTime: string; newElementId?: string }
  ): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(`${this.apiUrl}/move/${id}`, body);
  }

  getCalendarEvents(spaceId: string, elementId: string | null, start: string, end: string, type?: string): Observable<any[]> {
    let url = `${this.apiUrl}/events?spaceId=${spaceId}&start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`;
    if (elementId) url += `&elementId=${elementId}`;
    if (type) url += `&type=${type}`;
    return this.http.get<any[]>(url);
  }

  createReservation(body: { spaceId: string; elementId: string; startTime: string; endTime: string }): Observable<{ message: string }> {
    console.log(body);
    return this.http.post<{ message: string }>(this.apiUrl, body);
  }
}
