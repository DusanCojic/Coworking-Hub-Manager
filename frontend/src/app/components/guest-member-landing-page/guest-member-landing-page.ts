import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SpaceService } from '../../services/space.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-guest-member-landing-page',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './guest-member-landing-page.html'
})
export class GuestMemberLandingPageComponent implements OnInit {
  totalSpaces = 0;
  topSpaces: any[] = [];
  cities: string[] = [];

  searchName = '';
  selectedCities: string[] = [];

  selectedType: 'open_space' | 'office' | 'conference_room' | '' = '';
  capacity: number | null = null;

  searchResults: any[] = [];
  sortColumn: 'name' | 'city' | '' = '';
  sortDirection: 'asc' | 'desc' = 'asc';

  constructor(
    private spaceService: SpaceService,
    private authService: AuthService
  ) {}

  get isLoggedIn(): boolean {
    return this.authService.isLoggedIn();
  }

  ngOnInit(): void {
    this.spaceService.getCountAndTop5().subscribe({
      next: (data) => {
        this.totalSpaces = data.totalSpaces;
        this.topSpaces = data.topSpaces;
      },
      error: (err) => console.error('Greška:', err)
    });

    this.spaceService.getCities().subscribe({
      next: (cities) => this.cities = cities,
      error: (err) => console.error('Greška:', err)
    });
  }

  logout(): void {
    this.authService.logout();
  }

  toggleCitySelection(event: MouseEvent, city: string): void {
    event.preventDefault();

    const cityIndex = this.selectedCities.indexOf(city);
    if (cityIndex >= 0) {
      this.selectedCities = this.selectedCities.filter(selectedCity => selectedCity !== city);
      return;
    }

    this.selectedCities = [...this.selectedCities, city];
  }

  onTypeChange(type: 'open_space' | 'office' | 'conference_room'): void {
    if (this.selectedType === type) {
      this.selectedType = '';
    } else {
      this.selectedType = type;
    }
    if (this.selectedType !== 'office') {
      this.capacity = null;
    }
  }

  onSearch(): void {
    const body: { name?: string; cities?: string[]; type?: string; capacity?: number } = {};
    if (this.searchName.trim()) body.name = this.searchName.trim();
    if (this.selectedCities.length > 0) body.cities = this.selectedCities;
    if (this.selectedType) body.type = this.selectedType;
    if (this.selectedType === 'office' && this.capacity) body.capacity = this.capacity;

    this.spaceService.searchSpaces(body).subscribe({
      next: (results) => {
        this.searchResults = results;
        this.sortColumn = '';
      },
      error: (err) => console.error('Greška pri pretrazi:', err)
    });
  }

  sortBy(column: 'name' | 'city'): void {
    if (this.sortColumn === column) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortColumn = column;
      this.sortDirection = 'asc';
    }

    this.searchResults = [...this.searchResults].sort((a, b) => {
      const valA = String(a[column] || '').toLowerCase();
      const valB = String(b[column] || '').toLowerCase();

      const cmp = valA.localeCompare(valB, 'sr');

      return this.sortDirection === 'asc' ? cmp : -cmp;
    });
  }
}
