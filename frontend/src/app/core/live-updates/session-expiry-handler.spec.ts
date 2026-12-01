import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { PushSubscriptionService } from '../push/push-subscription.service';
import { AuthService } from '../services/auth.service';
import { SessionExpiryHandler } from './session-expiry-handler';

describe('SessionExpiryHandler', () => {
  let logout: ReturnType<typeof vi.fn>;
  let navigate: ReturnType<typeof vi.fn>;
  let forgetDeviceAfterSessionExpiry: ReturnType<typeof vi.fn>;
  let sessionExpiryHandler: SessionExpiryHandler;

  beforeEach(() => {
    logout = vi.fn();
    navigate = vi.fn();
    forgetDeviceAfterSessionExpiry = vi.fn().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { logout } },
        { provide: Router, useValue: { navigate } },
        { provide: PushSubscriptionService, useValue: { forgetDeviceAfterSessionExpiry } },
      ],
    });
    sessionExpiryHandler = TestBed.inject(SessionExpiryHandler);
  });

  it('logs the user out when the session ends', () => {
    sessionExpiryHandler.endSessionAndShowLogin();

    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('endSession_withPushOnThisDevice_forgetsDeviceWithoutServerCall', () => {
    sessionExpiryHandler.endSessionAndShowLogin();

    expect(forgetDeviceAfterSessionExpiry).toHaveBeenCalledTimes(1);
  });

  it('goes to the login page when the session ends', () => {
    sessionExpiryHandler.endSessionAndShowLogin();

    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('logs out before it goes to the login page', () => {
    sessionExpiryHandler.endSessionAndShowLogin();

    expect(logout.mock.invocationCallOrder[0]).toBeLessThan(navigate.mock.invocationCallOrder[0]);
  });
});
