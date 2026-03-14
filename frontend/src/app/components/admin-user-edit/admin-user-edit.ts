import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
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
}

@Component({
  selector: 'app-admin-user-edit',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './admin-user-edit.html'
})
export class AdminUserEditComponent implements OnInit {
  userId = '';
  user: AdminUser | null = null;

  username = '';
  firstName = '';
  lastName = '';
  email = '';
  phone = '';
  role: 'member' | 'manager' | 'admin' = 'member';
  status: 'pending' | 'active' | 'rejected' = 'pending';
  companyName = '';
  companyAddress = '';
  profilePicture: File | null = null;

  message = '';
  errorMessage = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private userService: UserService
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.errorMessage = 'Nedostaje ID korisnika.';
      return;
    }

    this.userId = id;
    this.loadUser();
  }

  loadUser(): void {
    this.message = '';
    this.errorMessage = '';

    this.userService.getAllUsersForAdmin().subscribe({
      next: (users) => {
        const foundUser = users.find((item) => item._id === this.userId) as AdminUser | undefined;
        if (!foundUser) {
          this.errorMessage = 'Korisnik nije pronađen.';
          return;
        }

        this.user = foundUser;
        this.username = foundUser.username;
        this.firstName = foundUser.firstName;
        this.lastName = foundUser.lastName;
        this.email = foundUser.email;
        this.phone = foundUser.phone;
        this.role = foundUser.role;
        this.status = foundUser.status;
        this.companyName = foundUser.companyName || '';
        this.companyAddress = foundUser.companyAddress || '';
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Greška pri učitavanju korisnika.';
      }
    });
  }

  onSubmit(): void {
    this.message = '';
    this.errorMessage = '';

    if (!this.username.trim() || !this.firstName.trim() || !this.lastName.trim() || !this.email.trim() || !this.phone.trim()) {
      this.errorMessage = 'Sva osnovna polja su obavezna.';
      return;
    }

    const formData = new FormData();
    formData.append('username', this.username.trim());
    formData.append('firstName', this.firstName.trim());
    formData.append('lastName', this.lastName.trim());
    formData.append('email', this.email.trim());
    formData.append('phone', this.phone.trim());
    formData.append('role', this.role);
    formData.append('status', this.status);

    if (this.role === 'manager') {
      formData.append('companyName', this.companyName.trim());
      formData.append('companyAddress', this.companyAddress.trim());
    } else {
      formData.append('companyName', '');
      formData.append('companyAddress', '');
    }

    if (this.profilePicture) {
      formData.append('profilePicture', this.profilePicture);
    }

    this.userService.updateUserByAdmin(this.userId, formData).subscribe({
      next: (response) => {
        this.message = response.message;
        this.profilePicture = null;
        this.loadUser();
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Greška pri ažuriranju korisnika.';
      }
    });
  }

  onProfileFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.profilePicture = input.files[0];
    }
  }

  backToUsers(): void {
    this.router.navigate(['/admin']);
  }
}
