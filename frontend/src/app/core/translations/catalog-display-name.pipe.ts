import { Pipe, PipeTransform, inject } from '@angular/core';

import { LanguageService } from '../services/language.service';
import { catalogDisplayName } from './catalog-display-name';

@Pipe({ name: 'catalogDisplayName', pure: false })
export class CatalogDisplayNamePipe implements PipeTransform {
  private readonly languageService = inject(LanguageService);

  transform(englishName: string): string {
    return catalogDisplayName(englishName, this.languageService.activeLanguage());
  }
}
