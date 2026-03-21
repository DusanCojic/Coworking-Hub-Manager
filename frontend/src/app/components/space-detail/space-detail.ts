import { Component, OnInit, AfterViewChecked } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { SpaceService } from '../../services/space.service';
import { AuthService } from '../../services/auth.service';
import { ManagerCalendarComponent } from '../reservation-calendar/reservation-calendar';
import { HeaderComponent } from '../header/header';
import { FooterComponent } from '../footer/footer';

declare var L: any;

@Component({
  selector: 'app-space-detail',
  standalone: true,
  imports: [RouterLink, FormsModule, ManagerCalendarComponent, DatePipe, HeaderComponent, FooterComponent],
  templateUrl: './space-detail.html',
  styleUrl: './space-detail.css'
})
export class SpaceDetailComponent implements OnInit, AfterViewChecked {
  space: any = null;
  spaceId = '';
  lastComments: any[] = [];
  selectedImage = '';
  currentUserId: string | null = null;
  private mapInitialized = false;

  isLoggedIn = false;
  isMember = false;
  canComment = false;
  canReact = false;
  isBanned = false;
  commentText = '';
  interactionMessage = '';
  reactMessage = '';
  searchType = '';

  constructor(
    private route: ActivatedRoute,
    private spaceService: SpaceService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    const user = this.authService.getUser();
    this.isLoggedIn = this.authService.isLoggedIn();
    if (user) {
      this.currentUserId = user.id;
      this.isMember = user.role === 'member';
    }

    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    this.spaceId = id;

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

    if (this.isLoggedIn && this.isMember) {
      this.checkPermissions(id);
    }

    this.searchType = this.route.snapshot.queryParamMap.get('type') || '';
  }

  private checkPermissions(spaceId: string): void {
    this.spaceService.isBanned(spaceId).subscribe({
      next: (data) => {
        this.isBanned = data.banned;
        if (this.isBanned) {
          this.interactionMessage = 'Banovani ste sa ovog prostora zbog višestrukih nepojavljivanja.';
        }
      },
      error: (err) => console.error('Greška pri proveri bana:', err)
    });

    this.spaceService.canComment(spaceId).subscribe({
      next: (data) => {
        this.canComment = data.canComment;
        if (!data.canComment && !this.isBanned) {
          this.interactionMessage = 'Nemate pravo na komentar. Potrebna je potvrđena rezervacija.';
        }
      },
      error: (err) => console.error('Greška pri proveri komentara:', err)
    });

    this.spaceService.canReact(spaceId).subscribe({
      next: (data) => {
        this.canReact = data.canReact;
        if (!data.canReact && !this.isBanned) {
          this.reactMessage = 'Nemate pravo na lajk/dislajk. Potrebna je potvrđena rezervacija.';
        }
      },
      error: (err) => console.error('Greška pri proveri reakcije:', err)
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

  onLike(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    this.space.likes++;
    this.spaceService.likeSpace(id).subscribe({
      next: () => this.checkPermissions(id),
      error: () => this.space.likes--
    });
  }

  onDislike(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    this.space.dislikes++;
    this.spaceService.dislikeSpace(id).subscribe({
      next: () => this.checkPermissions(id),
      error: () => this.space.dislikes--
    });
  }

  onSubmitComment(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id || !this.commentText.trim()) return;

    this.spaceService.addReview(id, this.commentText.trim()).subscribe({
      next: () => {
        this.commentText = '';
        this.spaceService.getSpaceDetails(id).subscribe({
          next: (data) => {
            this.space = data.space;
            this.lastComments = data.lastComments;
          }
        });
        this.checkPermissions(id);
      },
      error: (err) => console.error('Greška pri slanju komentara:', err)
    });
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
