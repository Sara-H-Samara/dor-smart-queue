import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ThemeChoice } from '../../../core/models/theme.model';
import { nextThemeChoice } from '../../../core/services/theme-choice-order';
import { ThemeService } from '../../../core/services/theme.service';
import { ICON_PATHS } from '../../icon/icon-paths';
import { ThemeToggle } from './theme-toggle';

describe('ThemeToggle', () => {
  let themeChoice: ReturnType<typeof signal<ThemeChoice>>;
  let cycleThemeChoice: ReturnType<typeof vi.fn>;

  function renderToggle(startChoice: ThemeChoice): ComponentFixture<ThemeToggle> {
    themeChoice = signal<ThemeChoice>(startChoice);
    cycleThemeChoice = vi.fn(() => themeChoice.update(nextThemeChoice));
    TestBed.configureTestingModule({
      providers: [{ provide: ThemeService, useValue: { themeChoice, cycleThemeChoice } }],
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

  it.each([
    ['light', 'Theme: Light'],
    ['dark', 'Theme: Dark'],
    ['system', 'Theme: Device'],
  ] as const)('shows the button name for the %s choice', (startChoice, expectedName) => {
    const fixture = renderToggle(startChoice);

    expect(toggleButton(fixture).textContent?.trim()).toBe(expectedName);
    expect(toggleButton(fixture).getAttribute('type')).toBe('button');
  });

  it('has no pressed state because there are three choices', () => {
    const fixture = renderToggle('dark');

    expect(toggleButton(fixture).hasAttribute('aria-pressed')).toBe(false);
  });

  it('cycles the choice when the button is clicked', async () => {
    const fixture = renderToggle('light');

    toggleButton(fixture).click();
    await fixture.whenStable();

    expect(cycleThemeChoice).toHaveBeenCalledTimes(1);
    expect(toggleButton(fixture).textContent?.trim()).toBe('Theme: Dark');
    expect(shownIconPath(fixture)).toBe(ICON_PATHS.moon);
  });

  it.each([
    ['light', 'sun'],
    ['dark', 'moon'],
    ['system', 'monitor'],
  ] as const)('shows the icon for the %s choice: %s', (startChoice, iconName) => {
    const fixture = renderToggle(startChoice);

    expect(shownIconPath(fixture)).toBe(ICON_PATHS[iconName]);
  });

  it('hides the icon from screen readers', () => {
    const fixture = renderToggle('light');

    expect(toggleButton(fixture).querySelector('app-icon')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
  });
});
