import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { UserService } from '../../services/user.service';
import { HeaderComponent } from '../header/header';
import { FooterComponent } from '../footer/footer';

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
  imports: [FormsModule, HeaderComponent, FooterComponent],
  templateUrl: './admin-user-edit.html',
  styleUrl: './admin-user-edit.css'
})
export class AdminUserEditComponent implements OnInit {
  private readonly minProfileImageSize = 100;
  private readonly maxProfileImageSize = 300;
  private hasInvalidProfileImageSelection = false;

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

  async onSubmit(): Promise<void> {
    this.message = '';
    const formValidationError = this.validateForm();
    if (formValidationError) {
      this.errorMessage = formValidationError;
      return;
    }

    if (this.hasInvalidProfileImageSelection) {
      if (!this.errorMessage) {
        this.errorMessage = 'Profilna slika nije ispravna.';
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

    this.errorMessage = '';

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

  async onProfileFileSelected(event: Event): Promise<void> {
    this.message = '';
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
      this.errorMessage = '';
      this.profilePicture = selectedFile;
    }
  }

  validateProfileImage(file: File): Promise<boolean> {
    return new Promise((resolve) => {
      const validTypes = ['image/jpeg', 'image/png'];
      if (!validTypes.includes(file.type)) {
        this.errorMessage = 'Slika mora biti u JPG ili PNG formatu.';
        resolve(false);
        return;
      }

      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        if (img.width < this.minProfileImageSize || img.height < this.minProfileImageSize) {
          this.errorMessage = `Slika mora biti minimalno ${this.minProfileImageSize}x${this.minProfileImageSize} piksela.`;
          resolve(false);
          return;
        }

        if (img.width > this.maxProfileImageSize || img.height > this.maxProfileImageSize) {
          this.errorMessage = `Slika mora biti maksimalno ${this.maxProfileImageSize}x${this.maxProfileImageSize} piksela.`;
          resolve(false);
          return;
        }

        resolve(true);
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        this.errorMessage = 'Nevalidna slika.';
        resolve(false);
      };

      img.src = objectUrl;
    });
  }

  validateForm(): string | null {
    if (!this.username.trim() || !this.firstName.trim() || !this.lastName.trim() || !this.email.trim() || !this.phone.trim()) {
      return 'Sva osnovna polja su obavezna.';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(this.email.trim())) {
      return 'E-mail adresa nije ispravna.';
    }

    if (this.role === 'manager' && (!this.companyName.trim() || !this.companyAddress.trim())) {
      return 'Polja firme su obavezna kada je korisnik menadžer.';
    }

    return null;
  }

  backToUsers(): void {
    this.router.navigate(['/admin']);
  }
}
