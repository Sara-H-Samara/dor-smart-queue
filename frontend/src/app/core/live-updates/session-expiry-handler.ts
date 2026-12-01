import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';

import { PushSubscriptionService } from '../push/push-subscription.service';
import { AuthService } from '../services/auth.service';

@Injectable({ providedIn: 'root' })
export class SessionExpiryHandler {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly pushSubscriptionService = inject(PushSubscriptionService);

  endSessionAndShowLogin(): void {
    void this.pushSubscriptionService.forgetDeviceAfterSessionExpiry();
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
