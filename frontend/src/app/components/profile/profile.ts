import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { AuthService } from '../../services/auth.service';
import { HeaderComponent } from '../header/header';
import { FooterComponent } from '../footer/footer';
import { UserService } from '../../services/user.service';
import { ReservationService } from '../../services/reservation.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe, HeaderComponent, FooterComponent],
  templateUrl: './profile.html',
  styleUrl: './profile.css'
})
export class ProfileComponent implements OnInit {
  private readonly minProfileImageSize = 100;
  private readonly maxProfileImageSize = 300;
  private hasInvalidProfileImageSelection = false;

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
  resSortColumn: 'spaceName' | 'city' | 'startTime' | 'endTime' | 'status' | '' = '';
  resSortDirection: 'asc' | 'desc' = 'asc';

  constructor(
    private authService: AuthService,
    private userService: UserService,
    private reservationService: ReservationService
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

        if (!this.isManager) {
          this.loadReservations();
        }
      },
      error: (err) => console.error('Greška pri učitavanju profila:', err)
    });
  }

  async onProfileFileSelected(event: Event): Promise<void> {
    this.profileMessage = '';
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const selectedFile = input.files[0];
      const isValid = await this.validateProfileImage(selectedFile);

      if (!isValid) {
        this.hasInvalidProfileImageSelection = true;
        this.profilePicture = null;
        input.value = '';
        return;
      }

      this.hasInvalidProfileImageSelection = false;
      this.profileError = '';
      this.profilePicture = selectedFile;
    }
  }

  validateProfileImage(file: File): Promise<boolean> {
    return new Promise((resolve) => {
      const validTypes = ['image/jpeg', 'image/png'];
      if (!validTypes.includes(file.type)) {
        this.profileError = 'Slika mora biti u JPG ili PNG formatu.';
        resolve(false);
        return;
      }

      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        if (img.width < this.minProfileImageSize || img.height < this.minProfileImageSize) {
          this.profileError = `Slika mora biti minimalno ${this.minProfileImageSize}x${this.minProfileImageSize} piksela.`;
          resolve(false);
          return;
        }

        if (img.width > this.maxProfileImageSize || img.height > this.maxProfileImageSize) {
          this.profileError = `Slika mora biti maksimalno ${this.maxProfileImageSize}x${this.maxProfileImageSize} piksela.`;
          resolve(false);
          return;
        }

        resolve(true);
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        this.profileError = 'Nevalidna slika.';
        resolve(false);
      };

      img.src = objectUrl;
    });
  }

  async onUpdateProfile(): Promise<void> {
    this.profileMessage = '';

    const formValidationError = this.validateProfileForm();
    if (formValidationError) {
      this.profileError = formValidationError;
      return;
    }

    if (this.hasInvalidProfileImageSelection) {
      if (!this.profileError) {
        this.profileError = 'Profilna slika nije ispravna.';
      }
      return;
    }

    if (this.profilePicture) {
      const isValidImage = await this.validateProfileImage(this.profilePicture);
      if (!isValidImage) {
        this.hasInvalidProfileImageSelection = true;
        this.profilePicture = null;
        return;
      }
    }

    this.profileError = '';

    const formData = new FormData();
    formData.append('firstName', this.editFirstName.trim());
    formData.append('lastName', this.editLastName.trim());
    formData.append('email', this.editEmail.trim());
    formData.append('phone', this.editPhone.trim());

    if (this.isManager) {
      formData.append('companyName', this.editCompanyName.trim());
      formData.append('companyAddress', this.editCompanyAddress.trim());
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

  validateProfileForm(): string | null {
    if (!this.editFirstName.trim() || !this.editLastName.trim() || !this.editEmail.trim() || !this.editPhone.trim()) {
      return 'Sva osnovna polja su obavezna.';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(this.editEmail.trim())) {
      return 'E-mail adresa nije ispravna.';
    }

    if (this.isManager && (!this.editCompanyName.trim() || !this.editCompanyAddress.trim())) {
      return 'Polja za firmu su obavezna za menadžera.';
    }

    return null;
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
