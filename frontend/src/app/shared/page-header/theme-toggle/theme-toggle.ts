import { Component, computed, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { ThemeService } from '../../../core/services/theme.service';
import { AppIcon } from '../../icon/app-icon';
import { THEME_CHOICE_ICONS } from './theme-choice-icons';

@Component({
  selector: 'app-theme-toggle',
  imports: [AppIcon, TranslocoPipe],
  templateUrl: './theme-toggle.html',
  styleUrl: './theme-toggle.scss',
})
export class ThemeToggle {
  private readonly themeService = inject(ThemeService);

  protected readonly themeChoice = this.themeService.themeChoice;
  protected readonly themeChoiceIcon = computed(() => THEME_CHOICE_ICONS[this.themeChoice()]);

  protected cycleThemeChoice(): void {
    this.themeService.cycleThemeChoice();
  }
}
