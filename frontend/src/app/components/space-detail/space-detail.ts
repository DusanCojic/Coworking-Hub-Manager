import { Component, OnInit, AfterViewChecked } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SpaceService } from '../../services/space.service';
import { AuthService } from '../../services/auth.service';

declare var L: any;

@Component({
  selector: 'app-space-detail',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './space-detail.html'
})
export class SpaceDetailComponent implements OnInit, AfterViewChecked {
  space: any = null;
  lastComments: any[] = [];
  selectedImage = '';
  currentUserId: string | null = null;
  private mapInitialized = false;

  constructor(
    private route: ActivatedRoute,
    private spaceService: SpaceService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    const user = this.authService.getUser();
    if (user) this.currentUserId = user.id;

    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;

    this.spaceService.getSpaceDetails(id).subscribe({
      next: (data) => {
        this.space = data.space;
        this.lastComments = data.lastComments;

        const savedImage = this.getCookie('space_image_' + id);
        if (savedImage && this.isValidImage(savedImage)) {
          this.selectedImage = savedImage;
        } else {
          this.selectedImage = this.space.mainImage;
        }
      },
      error: (err) => console.error('Greška:', err)
    });
  }

  ngAfterViewChecked(): void {
    if (this.space && !this.mapInitialized) {
      const mapContainer = document.getElementById('space-map');
      if (mapContainer) {
        this.mapInitialized = true;
        const lat = this.space.location?.lat;
        const lng = this.space.location?.lng;
        if (lat && lng) {
          const map = L.map('space-map').setView([lat, lng], 15);
          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors'
          }).addTo(map);
          L.marker([lat, lng]).addTo(map).bindPopup(this.space.name).openPopup();
        }
      }
    }
  }

  isCurrentUserComment(comment: any): boolean {
    return this.currentUserId !== null && comment.memberId === this.currentUserId;
  }

  private isValidImage(url: string): boolean {
    if (!this.space) return false;
    if (url === this.space.mainImage) return true;
    return this.space.gallery?.includes(url) || false;
  }

  selectImage(imageUrl: string): void {
    this.selectedImage = imageUrl;
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.setCookie('space_image_' + id, imageUrl, 30);
    }
  }

  private setCookie(name: string, value: string, days: number): void {
    const expires = new Date(Date.now() + days * 864e5).toUTCString();
    document.cookie = name + '=' + encodeURIComponent(value) + '; expires=' + expires + '; path=/';
  }

  private getCookie(name: string): string | null {
    const nameEq = name + '=';
    const cookies = document.cookie.split(';');
    for (const c of cookies) {
      const trimmed = c.trim();
      if (trimmed.startsWith(nameEq)) {
        return decodeURIComponent(trimmed.substring(nameEq.length));
      }
    }
    return null;
  }
}
