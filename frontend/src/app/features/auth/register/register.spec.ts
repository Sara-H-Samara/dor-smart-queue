import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY } from 'rxjs';

import { AuthService } from '../../../core/services/auth.service';
import { Register } from './register';

describe('Register', () => {
  it('shows the hero title and the Create an account heading, with no repeated sign-in prompt', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { register: vi.fn(), login: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(Register);

    fixture.detectChanges();

    const screenElement = fixture.nativeElement as HTMLElement;
    expect(screenElement.querySelector('.hero-title')?.textContent).toContain('A digital queue');
    expect(screenElement.textContent).not.toContain('Sign in or create an account to continue');
    expect(screenElement.querySelector('h1')?.textContent?.trim()).toBe('Create an account');
  });

  describe('password length', () => {
    const TOO_LONG_MESSAGE =
      'This password is too long. Use 8 to 72 characters. Arabic letters count as two.';
    const LENGTH_MESSAGE = 'Use 8 to 72 characters.';

    function submitRegistrationWithPassword(password: string) {
      const registerRequest = vi.fn(() => EMPTY);
      TestBed.configureTestingModule({
        providers: [
          provideRouter([]),
          { provide: AuthService, useValue: { register: registerRequest, login: vi.fn() } },
        ],
      });
      const fixture = TestBed.createComponent(Register);
      fixture.detectChanges();
      const screenElement = fixture.nativeElement as HTMLElement;

      typeInto(screenElement, '#fullName', 'Layla Ahmad');
      typeInto(screenElement, '#email', 'layla@example.com');
      typeInto(screenElement, '#password', password);
      screenElement.querySelector('form')?.dispatchEvent(new Event('submit'));
      fixture.detectChanges();

      return {
        registerRequest,
        passwordErrorText: screenElement.querySelector('#password-error')?.textContent?.trim(),
      };
    }

    function typeInto(screenElement: HTMLElement, selector: string, text: string): void {
      const input = screenElement.querySelector<HTMLInputElement>(selector)!;
      input.value = text;
      input.dispatchEvent(new Event('input'));
    }

    it('accepts a password of 72 characters', () => {
      const { registerRequest, passwordErrorText } = submitRegistrationWithPassword('a'.repeat(72));

      expect(registerRequest).toHaveBeenCalledTimes(1);
      expect(passwordErrorText).toBeUndefined();
    });

    it('accepts a password of exactly 72 bytes', () => {
      const { registerRequest, passwordErrorText } = submitRegistrationWithPassword('ا'.repeat(36));

      expect(registerRequest).toHaveBeenCalledTimes(1);
      expect(passwordErrorText).toBeUndefined();
    });

    it('rejects a password of 73 bytes and shows the too long message', () => {
      const { registerRequest, passwordErrorText } = submitRegistrationWithPassword(
        'ا'.repeat(36) + 'a',
      );

      expect(registerRequest).not.toHaveBeenCalled();
      expect(passwordErrorText).toBe(TOO_LONG_MESSAGE);
    });

    it('rejects 40 Arabic letters and sends no request', () => {
      const { registerRequest, passwordErrorText } = submitRegistrationWithPassword('ا'.repeat(40));

      expect(registerRequest).not.toHaveBeenCalled();
      expect(passwordErrorText).toBe(TOO_LONG_MESSAGE);
    });

    it('keeps the existing length message for a password shorter than 8 characters', () => {
      const { registerRequest, passwordErrorText } = submitRegistrationWithPassword('abc');

      expect(registerRequest).not.toHaveBeenCalled();
      expect(passwordErrorText).toBe(LENGTH_MESSAGE);
    });

    it('keeps the existing length message when the password is empty', () => {
      const { registerRequest, passwordErrorText } = submitRegistrationWithPassword('');

      expect(registerRequest).not.toHaveBeenCalled();
      expect(passwordErrorText).toBe(LENGTH_MESSAGE);
    });
  });
});
