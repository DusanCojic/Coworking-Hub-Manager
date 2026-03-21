import { Component, OnInit } from '@angular/core';
import { SpaceService } from '../../services/space.service';

interface AdminSpace {
  _id: string;
  name: string;
  city: string;
  address: string;
  companyName: string;
  pricePerHour: number;
  status: 'pending' | 'active';
}

@Component({
  selector: 'app-admin-space-management',
  standalone: true,
  templateUrl: './admin-space-management.html',
  styleUrl: './admin-space-management.css'
})
export class AdminSpaceManagementComponent implements OnInit {
  pendingSpaces: AdminSpace[] = [];
  approvedSpaces: AdminSpace[] = [];
  message = '';
  errorMessage = '';

  constructor(private spaceService: SpaceService) {}

  ngOnInit(): void {
    this.loadSpaces();
  }

  loadSpaces(): void {
    this.message = '';
    this.errorMessage = '';

    this.spaceService.getPendingSpacesForAdmin().subscribe({
      next: (spaces) => {
        this.pendingSpaces = spaces;
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Greška pri učitavanju pending prostora.';
      }
    });

    this.spaceService.searchSpaces({}).subscribe({
      next: (spaces) => {
        this.approvedSpaces = spaces;
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Greška pri učitavanju odobrenih prostora.';
      }
    });
  }

  approveSpace(space: AdminSpace): void {
    this.message = '';
    this.errorMessage = '';

    this.spaceService.approveSpaceByAdmin(space._id).subscribe({
      next: (response) => {
        this.message = response.message;
        this.pendingSpaces = this.pendingSpaces.filter((pendingSpace) => pendingSpace._id !== space._id);
        this.approvedSpaces = [{ ...space, status: 'active' }, ...this.approvedSpaces];
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Greška pri odobravanju prostora.';
      }
    });
  }
}