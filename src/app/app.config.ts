import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withHashLocation } from '@angular/router';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // No zone.js: signals tell Angular exactly what changed.
    provideZonelessChangeDetection(),
    // Hash URLs (#/stats) so a static host such as GitHub Pages never 404s on refresh.
    provideRouter(routes, withHashLocation()),
  ],
};
