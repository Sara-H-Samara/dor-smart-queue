import { ThemeChoice } from '../models/theme.model';

const NEXT_THEME_CHOICE: Record<ThemeChoice, ThemeChoice> = {
  light: 'dark',
  dark: 'system',
  system: 'light',
};

export function nextThemeChoice(themeChoice: ThemeChoice): ThemeChoice {
  return NEXT_THEME_CHOICE[themeChoice];
}
