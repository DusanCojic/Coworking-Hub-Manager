import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UserService } from '../../services/user.service';

interface AdminUser {
  _id: string;
  username: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  role: 'member' | 'manager' | 'admin';
  status: 'pending' | 'active' | 'rejected';
  profilePicture?: string;
  companyName?: string;
  companyAddress?: string;
  companyId?: string;
  pib?: string;
}

@Component({
  selector: 'app-admin-user-management',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './admin-user-management.html',
  styleUrl: './admin-user-management.css'
})
export class AdminUserManagementComponent implements OnInit {
  users: AdminUser[] = [];
  message = '';
  errorMessage = '';

  constructor(
    private userService: UserService
  ) {}

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.message = '';
    this.errorMessage = '';

    this.userService.getAllUsersForAdmin().subscribe({
      next: (users) => {
        this.users = users;
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Greška pri učitavanju korisnika.';
      }
    });
  }

  toggleApproval(user: AdminUser): void {
    if (user.role === 'admin') {
      this.errorMessage = 'Nije dozvoljena izmena statusa admin naloga.';
      return;
    }

    const nextStatus = user.status === 'active' ? 'rejected' : 'active';
    this.message = '';
    this.errorMessage = '';

    this.userService.updateUserByAdmin(user._id, { status: nextStatus }).subscribe({
      next: (response) => {
        this.message = response.message;
        this.loadUsers();
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Greška pri promeni statusa korisnika.';
      }
    });
  }

  deleteUser(user: AdminUser): void {
    if (user.role === 'admin') {
      this.errorMessage = 'Nije dozvoljeno brisanje admin naloga.';
      return;
    }

    const confirmed = window.confirm(`Da li ste sigurni da želite da obrišete korisnika ${user.username}?`);
    if (!confirmed) {
      return;
    }

    this.message = '';
    this.errorMessage = '';

    this.userService.deleteUserByAdmin(user._id).subscribe({
      next: (response) => {
        this.message = response.message;
        this.loadUsers();
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Greška pri brisanju korisnika.';
      }
    });
  }

  getApprovalLabel(user: AdminUser): string {
    return user.status === 'active' ? 'Ne odobri' : 'Odobri';
  }
}
