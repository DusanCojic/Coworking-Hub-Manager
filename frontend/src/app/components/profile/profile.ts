import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { AuthService } from '../../services/auth.service';
import { UserService } from '../../services/user.service';
import { ReservationService } from '../../services/reservation.service';
import { SpaceService } from '../../services/space.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe],
  templateUrl: './profile.html'
})
export class ProfileComponent implements OnInit {
  profile: any = null;
  editFirstName = '';
  editLastName = '';
  editEmail = '';
  editPhone = '';
  editCompanyName = '';
  editCompanyAddress = '';
  editCompanyId = '';
  editPib = '';
  profilePicture: File | null = null;
  profileMessage = '';
  profileError = '';

  reservations: any[] = [];
  managedSpaces: any[] = [];
  resSortColumn: 'spaceName' | 'city' | 'startTime' | 'endTime' | 'status' | '' = '';
  resSortDirection: 'asc' | 'desc' = 'asc';

  constructor(
    private authService: AuthService,
    private userService: UserService,
    private reservationService: ReservationService,
    private spaceService: SpaceService
  ) {}

  ngOnInit(): void {
    this.loadProfile();
  }

  get isManager(): boolean {
    return this.profile?.role === 'manager';
  }

  loadProfile(): void {
    this.userService.getProfile().subscribe({
      next: (profile) => {
        this.profile = profile;
        this.editFirstName = profile.firstName;
        this.editLastName = profile.lastName;
        this.editEmail = profile.email;
        this.editPhone = profile.phone;
        this.editCompanyName = profile.companyName || '';
        this.editCompanyAddress = profile.companyAddress || '';
        this.editCompanyId = profile.companyId || '';
        this.editPib = profile.pib || '';

        if (this.isManager) {
          this.loadManagedSpaces();
        } else {
          this.loadReservations();
        }
      },
      error: (err) => console.error('Greška pri učitavanju profila:', err)
    });
  }

  onProfileFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.profilePicture = input.files[0];
    }
  }

  onUpdateProfile(): void {
    this.profileMessage = '';
    this.profileError = '';

    const formData = new FormData();
    formData.append('firstName', this.editFirstName);
    formData.append('lastName', this.editLastName);
    formData.append('email', this.editEmail);
    formData.append('phone', this.editPhone);

    if (this.isManager) {
      formData.append('companyName', this.editCompanyName);
      formData.append('companyAddress', this.editCompanyAddress);
    }

    if (this.profilePicture) {
      formData.append('profilePicture', this.profilePicture);
    }

    this.userService.updateProfile(formData).subscribe({
      next: (response) => {
        this.profileMessage = response.message;
        this.profile = response.user;
        this.editCompanyName = response.user.companyName || '';
        this.editCompanyAddress = response.user.companyAddress || '';
        this.editCompanyId = response.user.companyId || '';
        this.editPib = response.user.pib || '';
        this.profilePicture = null;
      },
      error: (err) => {
        this.profileError = err.error?.message || 'Greška pri ažuriranju profila.';
      }
    });
  }

  loadReservations(): void {
    this.reservationService.getMemberReservations().subscribe({
      next: (data) => {
        this.reservations = data;
      },
      error: (err) => console.error('Greška pri učitavanju rezervacija:', err)
    });
  }

  loadManagedSpaces(): void {
    this.spaceService.getManagedSpaces().subscribe({
      next: (spaces) => {
        this.managedSpaces = spaces;
      },
      error: (err) => console.error('Greška pri učitavanju prostora menadžera:', err)
    });
  }

  getOpenSpaceRows(elements: any[] | undefined): string[] {
    if (!elements || !Array.isArray(elements)) {
      return [];
    }

    return elements
      .filter((element) => element?.type === 'open_space' && Number(element?.capacity) >= 5)
      .map((element) => `Otvoreni prostor (${Number(element.capacity)} stolova)`);
  }

  getOfficeRows(elements: any[] | undefined): string[] {
    if (!elements || !Array.isArray(elements)) {
      return [];
    }

    const offices = new Map<string, number>();

    elements
      .filter((element) => element?.type === 'office' && element?.name)
      .forEach((element) => {
        const key = String(element.name).trim();
        if (!offices.has(key)) {
          offices.set(key, Number(element.capacity) || 0);
        }
      });

    return Array.from(offices.entries()).map(([name, capacity]) => `${name} - ${capacity} stola`);
  }

  getConferenceRoomRows(elements: any[] | undefined): string[] {
    if (!elements || !Array.isArray(elements)) {
      return [];
    }

    const roomNames = new Set<string>();

    elements
      .filter((element) => element?.type === 'conference_room' && element?.name)
      .forEach((element) => {
        roomNames.add(String(element.name).trim());
      });

    return Array.from(roomNames.values());
  }

  canCancel(reservation: any): boolean {
    const now = new Date();
    const start = new Date(reservation.startTime);
    const diff = start.getTime() - now.getTime();
    return diff >= 12 * 60 * 60 * 1000 && reservation.status !== 'canceled';
  }

  onCancel(reservationId: string): void {
    this.reservationService.cancelReservation(reservationId).subscribe({
      next: () => {
        this.loadReservations();
      },
      error: (err) => console.error('Greška pri otkazivanju:', err)
    });
  }

  sortResBy(column: 'spaceName' | 'city' | 'startTime' | 'endTime' | 'status'): void {
    if (this.resSortColumn === column) {
      this.resSortDirection = this.resSortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.resSortColumn = column;
      this.resSortDirection = 'asc';
    }

    this.reservations = [...this.reservations].sort((a, b) => {
      let valA: string;
      let valB: string;

      if (column === 'spaceName') {
        valA = (a.spaceId?.name || '').toLowerCase();
        valB = (b.spaceId?.name || '').toLowerCase();
      } else if (column === 'city') {
        valA = (a.spaceId?.city || '').toLowerCase();
        valB = (b.spaceId?.city || '').toLowerCase();
      } else {
        valA = String(a[column] || '').toLowerCase();
        valB = String(b[column] || '').toLowerCase();
      }

      const cmp = valA.localeCompare(valB, 'sr');
      return this.resSortDirection === 'asc' ? cmp : -cmp;
    });
  }

  logout(): void {
    this.authService.logout();
  }
}
