import { Routes } from '@angular/router';

import { authGuard } from './core/guards/auth.guard';
import { loggedOutOnlyGuard } from './core/guards/logged-out-only.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  {
    path: 'login',
    title: 'pageTitles.login',
    canActivate: [loggedOutOnlyGuard],
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'register',
    title: 'pageTitles.register',
    canActivate: [loggedOutOnlyGuard],
    loadComponent: () => import('./features/auth/register/register').then((m) => m.Register),
  },
  {
    path: 'student',
    title: 'pageTitles.student',
    canActivate: [authGuard, roleGuard('STUDENT')],
    loadComponent: () =>
      import('./features/student/student-ticket-page/student-ticket-page').then(
        (m) => m.StudentTicketPage,
      ),
  },
  {
    path: 'staff',
    title: 'pageTitles.staff',
    canActivate: [authGuard, roleGuard('STAFF')],
    loadComponent: () =>
      import('./features/staff/staff-desk-page/staff-desk-page').then((m) => m.StaffDeskPage),
  },
  {
    path: 'admin',
    title: 'pageTitles.admin',
    canActivate: [authGuard, roleGuard('ADMIN')],
    loadComponent: () => import('./features/admin/admin-home/admin-home').then((m) => m.AdminHome),
  },
  {
    path: 'admin/users',
    title: 'pageTitles.users',
    canActivate: [authGuard, roleGuard('ADMIN')],
    loadComponent: () =>
      import('./features/admin/user-roles-page/user-roles-page').then((m) => m.UserRolesPage),
  },
  {
    path: 'admin/statistics',
    title: 'pageTitles.statistics',
    canActivate: [authGuard, roleGuard('ADMIN')],
    loadComponent: () =>
      import('./features/admin/daily-statistics-page/daily-statistics-page').then(
        (m) => m.DailyStatisticsPage,
      ),
  },
  {
    path: 'waiting-room',
    title: 'pageTitles.waitingRoom',
    loadComponent: () =>
      import('./features/waiting-screen/waiting-screen-page/waiting-screen-page').then(
        (m) => m.WaitingScreenPage,
      ),
  },
  { path: '**', redirectTo: 'login' },
];
