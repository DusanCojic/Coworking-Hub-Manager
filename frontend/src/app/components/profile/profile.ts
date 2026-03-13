import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { AuthService } from '../../services/auth.service';
import { UserService } from '../../services/user.service';
import { ReservationService } from '../../services/reservation.service';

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
  profilePicture: File | null = null;
  profileMessage = '';
  profileError = '';

  reservations: any[] = [];
  resSortColumn: 'spaceName' | 'city' | 'startTime' | 'endTime' | 'status' | '' = '';
  resSortDirection: 'asc' | 'desc' = 'asc';

  constructor(
    private authService: AuthService,
    private userService: UserService,
    private reservationService: ReservationService
  ) {}

  ngOnInit(): void {
    this.loadProfile();
    this.loadReservations();
  }

  loadProfile(): void {
    this.userService.getProfile().subscribe({
      next: (profile) => {
        this.profile = profile;
        this.editFirstName = profile.firstName;
        this.editLastName = profile.lastName;
        this.editEmail = profile.email;
        this.editPhone = profile.phone;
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

    if (this.profilePicture) {
      formData.append('profilePicture', this.profilePicture);
    }

    this.userService.updateProfile(formData).subscribe({
      next: (response) => {
        this.profileMessage = response.message;
        this.profile = response.user;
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
