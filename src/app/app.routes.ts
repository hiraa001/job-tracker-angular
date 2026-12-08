import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Board · Job Tracker',
    loadComponent: () => import('./board/board').then((m) => m.Board),
  },
  {
    path: 'reminders',
    title: 'Reminders · Job Tracker',
    loadComponent: () => import('./reminders/reminders-page').then((m) => m.RemindersPage),
  },
  {
    path: 'stats',
    title: 'Stats · Job Tracker',
    loadComponent: () => import('./stats/stats-page').then((m) => m.StatsPage),
  },
  { path: '**', redirectTo: '' },
];
