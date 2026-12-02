import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ThemeName } from '../../../core/models/theme.model';
import { ThemeService } from '../../../core/services/theme.service';
import { ICON_PATHS } from '../../icon/icon-paths';
import { ThemeToggle } from './theme-toggle';

describe('ThemeToggle', () => {
  let activeTheme: ReturnType<typeof signal<ThemeName>>;
  let switchTheme: ReturnType<typeof vi.fn>;

  function renderToggle(startTheme: ThemeName): ComponentFixture<ThemeToggle> {
    activeTheme = signal<ThemeName>(startTheme);
    switchTheme = vi.fn(() => activeTheme.update((theme) => (theme === 'dark' ? 'light' : 'dark')));
    TestBed.configureTestingModule({
      providers: [{ provide: ThemeService, useValue: { activeTheme, switchTheme } }],
    });
    const fixture = TestBed.createComponent(ThemeToggle);
    fixture.detectChanges();
    return fixture;
  }

  function toggleButton(fixture: ComponentFixture<ThemeToggle>): HTMLButtonElement {
    return (fixture.nativeElement as HTMLElement).querySelector('button') as HTMLButtonElement;
  }

  function shownIconPath(fixture: ComponentFixture<ThemeToggle>): string | null | undefined {
    return toggleButton(fixture).querySelector('path')?.getAttribute('d');
  }

  it('shows a button named Dark mode', () => {
    const fixture = renderToggle('light');

    expect(toggleButton(fixture).textContent?.trim()).toBe('Dark mode');
    expect(toggleButton(fixture).getAttribute('type')).toBe('button');
  });

  it('marks the button as pressed when the dark theme is active', () => {
    const fixture = renderToggle('dark');

    expect(toggleButton(fixture).getAttribute('aria-pressed')).toBe('true');
  });

  it('marks the button as not pressed when the light theme is active', () => {
    const fixture = renderToggle('light');

    expect(toggleButton(fixture).getAttribute('aria-pressed')).toBe('false');
  });

  it('switches the theme when the button is clicked', async () => {
    const fixture = renderToggle('light');

    toggleButton(fixture).click();
    await fixture.whenStable();

    expect(switchTheme).toHaveBeenCalledTimes(1);
    expect(toggleButton(fixture).getAttribute('aria-pressed')).toBe('true');
  });

  it('shows the moon icon in the light theme and the sun icon in the dark theme', async () => {
    const fixture = renderToggle('light');
    expect(shownIconPath(fixture)).toBe(ICON_PATHS.moon);

    activeTheme.set('dark');
    await fixture.whenStable();

    expect(shownIconPath(fixture)).toBe(ICON_PATHS.sun);
  });

  it('hides the icon from screen readers', () => {
    const fixture = renderToggle('light');

    expect(toggleButton(fixture).querySelector('app-icon')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
  });
});
