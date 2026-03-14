import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { AuthService } from '../../services/auth.service';
import { SpaceService } from '../../services/space.service';
import { ReservationService } from '../../services/reservation.service';

@Component({
  selector: 'app-manager-landing-page',
  standalone: true,
  imports: [RouterLink, DatePipe],
  templateUrl: './manager-landing-page.html'
})
export class ManagerLandingPageComponent implements OnInit {
  managedSpaces: any[] = [];
  managedReservations: any[] = [];
  reservationMessage = '';
  reservationError = '';

  constructor(
    private authService: AuthService,
    private spaceService: SpaceService,
    private reservationService: ReservationService
  ) {}

  ngOnInit(): void {
    this.loadManagedSpaces();
    this.loadManagedReservations();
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
