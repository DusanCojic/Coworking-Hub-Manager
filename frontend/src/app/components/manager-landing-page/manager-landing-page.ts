import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { SpaceService } from '../../services/space.service';
import { ReservationService } from '../../services/reservation.service';
import { ReportsService } from '../../services/reports.service';
import { ManagerCalenderComponent } from '../manager-calender/manager-calender';
import { HeaderComponent } from '../header/header';
import { FooterComponent } from '../footer/footer';

@Component({
  selector: 'app-manager-landing-page',
  standalone: true,
  imports: [RouterLink, DatePipe, FormsModule, ManagerCalenderComponent, HeaderComponent, FooterComponent],
  templateUrl: './manager-landing-page.html',
  styleUrl: './manager-landing-page.css'
})
export class ManagerLandingPageComponent implements OnInit {
  managedSpaces: any[] = [];
  managedReservations: any[] = [];
  reservationMessage = '';
  reservationError = '';
  reportMonth = '';
  reportMessage = '';
  reportError = '';

  constructor(
    private authService: AuthService,
    private spaceService: SpaceService,
    private reservationService: ReservationService,
    private reportsService: ReportsService
  ) {}

  ngOnInit(): void {
    this.reportMonth = this.getCurrentMonthValue();
    this.loadManagedSpaces();
    this.loadManagedReservations();
  }

  private getCurrentMonthValue(): string {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    return `${now.getFullYear()}-${month}`;
  }

  private getMonthAndYear(value: string): { month: number; year: number } | null {
    if (!value) {
      return null;
    }

    const [yearStr, monthStr] = value.split('-');
    const month = Number(monthStr);
    const year = Number(yearStr);

    if (!month || !year) {
      return null;
    }

    return { month, year };
  }

  private getFilename(contentDisposition: string | null, fallback: string): string {
    if (!contentDisposition) {
      return fallback;
    }

    const match = contentDisposition.match(/filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i);
    const rawFilename = match?.[1] || match?.[2];
    if (!rawFilename) {
      return fallback;
    }

    return decodeURIComponent(rawFilename);
  }

  downloadMonthlyPdfReport(): void {
    this.reportMessage = '';
    this.reportError = '';

    const parsed = this.getMonthAndYear(this.reportMonth);
    if (!parsed) {
      this.reportError = 'Izaberite mesec i godinu za izveštaj.';
      return;
    }

    this.reportsService.downloadMonthlyPdf(parsed.month, parsed.year).subscribe({
      next: (response) => {
        if (!response.body) {
          this.reportError = 'PDF nije dostupan za preuzimanje.';
          return;
        }

        const filename = this.getFilename(
          response.headers.get('content-disposition'),
          `report_${parsed.month}_${parsed.year}.pdf`
        );

        const blobUrl = URL.createObjectURL(response.body);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = filename;
        link.click();
        URL.revokeObjectURL(blobUrl);

        this.reportMessage = 'PDF izveštaj je uspešno preuzet.';
      },
      error: (err) => {
        this.reportError = err.error?.message || 'Greška pri generisanju PDF izveštaja.';
      }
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

  loadManagedReservations(): void {
    this.reservationService.getManagedReservations().subscribe({
      next: (reservations) => {
        this.managedReservations = reservations;
      },
      error: (err) => console.error('Greška pri učitavanju rezervacija menadžera:', err)
    });
  }

  getSpaceById(spaceId: any): any | null {
    const id = this.getEntityId(spaceId);
    return this.managedSpaces.find((space) => this.getEntityId(space._id) === id) || null;
  }

  getEntityId(entity: any): string {
    if (!entity) {
      return '';
    }

    if (typeof entity === 'string') {
      return entity;
    }

    return String(entity._id || '');
  }

  getMemberDisplay(member: any): string {
    if (!member) {
      return '-';
    }

    if (typeof member === 'string') {
      return member;
    }

    const fullName = `${member.firstName || ''} ${member.lastName || ''}`.trim();
    if (fullName) {
      return fullName;
    }

    return member.username || String(member._id || '-');
  }

  canUpdateAttendance(reservation: any): boolean {
    if (!reservation || reservation.status !== 'pending') {
      return false;
    }

    const now = new Date();
    const start = new Date(reservation.startTime);
    const limit = new Date(start.getTime() + 10 * 60 * 1000);

    return now >= start && now <= limit;
  }

  updateAttendance(reservationId: string, status: 'confirmed' | 'no_show'): void {
    this.reservationMessage = '';
    this.reservationError = '';

    this.reservationService.updateAttendance(reservationId, status).subscribe({
      next: (response) => {
        this.reservationMessage = response.message;
        this.loadManagedReservations();
      },
      error: (err) => {
        this.reservationError = err.error?.message || 'Greška pri evidenciji prisustva.';
      }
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

  logout(): void {
    this.authService.logout();
  }
}
