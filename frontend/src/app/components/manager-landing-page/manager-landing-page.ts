import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { SpaceService } from '../../services/space.service';

@Component({
  selector: 'app-manager-landing-page',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './manager-landing-page.html'
})
export class ManagerLandingPageComponent implements OnInit {
  managedSpaces: any[] = [];

  constructor(
    private authService: AuthService,
    private spaceService: SpaceService
  ) {}

  ngOnInit(): void {
    this.loadManagedSpaces();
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

  logout(): void {
    this.authService.logout();
  }
}
