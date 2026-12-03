import { TestBed } from '@angular/core/testing';

import { AppIcon } from './app-icon';
import { IconName } from './icon-name';
import { ICON_PATHS } from './icon-paths';

describe('AppIcon', () => {
  function renderIcon(iconName: IconName): HTMLElement {
    const fixture = TestBed.createComponent(AppIcon);
    fixture.componentRef.setInput('iconName', iconName);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('draws the path of the given icon', () => {
    const iconElement = renderIcon('plus');

    expect(iconElement.querySelector('path')?.getAttribute('d')).toBe(ICON_PATHS.plus);
  });

  it('hides the icon from screen readers', () => {
    const iconElement = renderIcon('pencil');

    expect(iconElement.getAttribute('aria-hidden')).toBe('true');
    expect(iconElement.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it.each(['arrowRight', 'signOut'] as const)(
    'marks the %s icon to be mirrored in right-to-left pages',
    (iconName) => {
      expect(renderIcon(iconName).classList).toContain('mirrored-in-rtl');
    },
  );

  it.each(['pencil', 'desk', 'plus', 'people', 'clock', 'moon', 'sun', 'monitor'] as const)(
    'does not mirror the %s icon',
    (iconName) => {
      expect(renderIcon(iconName).classList).not.toContain('mirrored-in-rtl');
    },
  );

  it('draws a non-empty path for every icon name', () => {
    const iconNames = Object.keys(ICON_PATHS) as IconName[];

    for (const iconName of iconNames) {
      expect(renderIcon(iconName).querySelector('path')?.getAttribute('d')?.length).toBeGreaterThan(
        0,
      );
    }
  });
});
