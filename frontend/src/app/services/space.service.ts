import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class SpaceService {
  private readonly apiUrl = 'http://localhost:4000/api/spaces';

  constructor(private http: HttpClient) {}

  getCountAndTop5(): Observable<{ totalSpaces: number; topSpaces: any[] }> {
    return this.http.get<{ totalSpaces: number; topSpaces: any[] }>(`${this.apiUrl}/count-top5`);
  }

  getCities(): Observable<string[]> {
    return this.http.get<string[]>(`${this.apiUrl}/cities`);
  }

  searchSpaces(body: { name?: string; cities?: string[]; type?: string; capacity?: number }): Observable<any[]> {
    return this.http.post<any[]>(`${this.apiUrl}/search`, body);
  }

  getSpaceDetails(id: string): Observable<{ space: any; lastComments: any[] }> {
    return this.http.get<{ space: any; lastComments: any[] }>(`${this.apiUrl}/${id}`);
  }
}
