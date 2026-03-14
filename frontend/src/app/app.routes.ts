import { Routes } from '@angular/router';
import { LoginComponent } from './components/login/login';
import { AdminLoginComponent } from './components/admin-login/admin-login';
import { RegisterComponent } from './components/register/register';
import { ForgotPasswordComponent } from './components/forgot-password/forgot-password';
import { ResetPasswordComponent } from './components/reset-password/reset-password';
import { LandingComponent } from './components/landing-page/landing-page';
import { SpaceDetailComponent } from './components/space-detail/space-detail';
import { ProfileComponent } from './components/profile/profile';
import { AddSpaceComponent } from './components/add-space/add-space';
import { EditSpaceComponent } from './components/edit-space/edit-space';

export const routes: Routes = [
  { path: '', component: LandingComponent },
  { path: 'login', component: LoginComponent },
  { path: 'admin-login', component: AdminLoginComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'forgot-password', component: ForgotPasswordComponent },
  { path: 'reset-password', component: ResetPasswordComponent },
  { path: 'space/:id', component: SpaceDetailComponent },
  { path: 'profile', component: ProfileComponent },
  { path: 'manager/add-space', component: AddSpaceComponent },
  { path: 'manager/edit-space/:id', component: EditSpaceComponent }
];
