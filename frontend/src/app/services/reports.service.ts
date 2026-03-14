import { Injectable } from '@angular/core';
import { HttpClient, HttpResponse } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ReportsService {
  private readonly apiUrl = 'http://localhost:4000/api/reports';

  constructor(private http: HttpClient) {}

  downloadMonthlyPdf(month: number, year: number): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.apiUrl}/monthly-pdf?month=${month}&year=${year}`, {
      observe: 'response',
      responseType: 'blob'
    });
  }
}