import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  Route,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';

import { routes } from './app.routes';
import { authGuard } from './core/guards/auth.guard';
import { Role } from './core/models/auth.model';
import { AuthService } from './core/services/auth.service';

describe('routes', () => {
  const usersRouteIndex = routes.findIndex((route) => route.path === 'admin/users');
  const usersRoute = routes[usersRouteIndex];
  const statisticsRouteIndex = routes.findIndex((route) => route.path === 'admin/statistics');
  const statisticsRoute = routes[statisticsRouteIndex];
  const fallbackIndex = routes.findIndex((route) => route.path === '**');

  function runRoleGuardAs(protectedRoute: Route, role: Role): ReturnType<CanActivateFn> {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { role: () => role } }],
    });
    const roleGuard = protectedRoute.canActivate?.[1] as CanActivateFn;
    return TestBed.runInInjectionContext(() =>
      roleGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );
  }

  it('protects the users page with the login guard first', () => {
    expect(usersRoute.canActivate?.length).toBe(2);
    expect(usersRoute.canActivate?.[0]).toBe(authGuard);
  });

  it('lets an admin open the users page', () => {
    expect(runRoleGuardAs(usersRoute, 'ADMIN')).toBe(true);
  });

  it('sends staff to their own home instead of the users page', () => {
    const result = runRoleGuardAs(usersRoute, 'STAFF');

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/staff');
  });

  it('places the users page before the fallback route', () => {
    expect(usersRouteIndex).toBeGreaterThan(-1);
    expect(usersRouteIndex).toBeLessThan(fallbackIndex);
  });

  it('protects the statistics page with the login guard first', () => {
    expect(statisticsRoute.canActivate?.length).toBe(2);
    expect(statisticsRoute.canActivate?.[0]).toBe(authGuard);
  });

  it('lets an admin open the statistics page', () => {
    expect(runRoleGuardAs(statisticsRoute, 'ADMIN')).toBe(true);
  });

  it('sends staff to their own home instead of the statistics page', () => {
    const result = runRoleGuardAs(statisticsRoute, 'STAFF');

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/staff');
  });

  it('places the statistics page before the fallback route', () => {
    expect(statisticsRouteIndex).toBeGreaterThan(-1);
    expect(statisticsRouteIndex).toBeLessThan(fallbackIndex);
  });
});
