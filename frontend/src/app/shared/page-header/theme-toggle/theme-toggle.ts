import { Component, computed, inject } from '@angular/core';

import { ThemeService } from '../../../core/services/theme.service';
import { AppIcon } from '../../icon/app-icon';

@Component({
  selector: 'app-theme-toggle',
  imports: [AppIcon],
  templateUrl: './theme-toggle.html',
  styleUrl: './theme-toggle.scss',
})
export class ThemeToggle {
  private readonly themeService = inject(ThemeService);

  protected readonly isDarkThemeActive = computed(() => this.themeService.activeTheme() === 'dark');

  protected switchTheme(): void {
    this.themeService.switchTheme();
  }
}
