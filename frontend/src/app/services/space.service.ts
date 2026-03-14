import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class SpaceService {
  private readonly apiUrl = 'http://localhost:4000/api/spaces';
  private readonly adminApiUrl = 'http://localhost:4000/api/admin';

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

  canComment(id: string): Observable<{ canComment: boolean }> {
    return this.http.get<{ canComment: boolean }>(`${this.apiUrl}/${id}/can-comment`);
  }

  isBanned(id: string): Observable<{ banned: boolean }> {
    return this.http.get<{ banned: boolean }>(`${this.apiUrl}/${id}/is-banned`);
  }

  canReact(id: string): Observable<{ canReact: boolean }> {
    return this.http.get<{ canReact: boolean }>(`${this.apiUrl}/${id}/can-react`);
  }

  likeSpace(id: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/${id}/like`, {});
  }

  dislikeSpace(id: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/${id}/dislike`, {});
  }

  addReview(id: string, text: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/${id}/review`, { text });
  }

  getSpaceElements(spaceId: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/${spaceId}/elements`);
  }

  getManagedSpaces(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/manager`);
  }

  createSpace(formData: FormData): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/create`, formData);
  }

  updateSpace(id: string, formData: FormData): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(`${this.apiUrl}/update/${id}`, formData);
  }

  getPendingSpacesForAdmin(): Observable<any[]> {
    return this.http.get<any[]>(`${this.adminApiUrl}/spaces/pending`);
  }

  approveSpaceByAdmin(spaceId: string): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(`${this.adminApiUrl}/spaces/${spaceId}/approve`, {});
  }
}
