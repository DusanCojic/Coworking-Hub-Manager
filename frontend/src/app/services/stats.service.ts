import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface SpacePopularityStat {
  spaceId: string;
  name: string;
  reservations: number;
  likes: number;
  dislikes: number;
}

export interface SpaceRevenueStat {
  spaceId: string;
  name: string;
  revenue: number;
}

@Injectable({ providedIn: 'root' })
export class StatsService {
  private readonly apiUrl = 'http://localhost:4000/api/stats';

  constructor(private http: HttpClient) {}

  getPopularity(): Observable<SpacePopularityStat[]> {
    return this.http.get<SpacePopularityStat[]>(`${this.apiUrl}/popularity`);
  }

  getRevenue(): Observable<SpaceRevenueStat[]> {
    return this.http.get<SpaceRevenueStat[]>(`${this.apiUrl}/revenue`);
  }
}
