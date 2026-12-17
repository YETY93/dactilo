import { inject } from '@angular/core';
import type { CanActivateFn, Routes } from '@angular/router';
import { Router } from '@angular/router';
import { SettingsService } from './application/services/settings.service';
import { ShellComponent } from './ui/layout/shell.component';

export const onboardingGuard: CanActivateFn = async () => {
  const settings = inject(SettingsService);
  const router = inject(Router);
  await settings.init();
  if (settings.settings().onboardingCompleted) return true;
  return router.parseUrl('/onboarding');
};

export const routes: Routes = [
  {
    path: 'onboarding',
    title: 'Dactilo — Configuración inicial',
    loadComponent: () =>
      import('./ui/pages/onboarding/onboarding.component').then((m) => m.OnboardingComponent),
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [onboardingGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      {
        path: 'inicio',
        title: 'Inicio — Dactilo',
        loadComponent: () => import('./ui/pages/home/home.component').then((m) => m.HomeComponent),
      },
      {
        path: 'lecciones',
        title: 'Lecciones — Dactilo',
        loadComponent: () =>
          import('./ui/pages/lessons/lessons.component').then((m) => m.LessonsComponent),
      },
      {
        path: 'biblioteca',
        title: 'Biblioteca — Dactilo',
        loadComponent: () =>
          import('./ui/pages/library/library.component').then((m) => m.LibraryComponent),
      },
      {
        path: 'biblioteca/agregar',
        title: 'Añadir texto — Dactilo',
        loadComponent: () =>
          import('./ui/pages/library/add-content.component').then((m) => m.AddContentComponent),
      },
      {
        path: 'biblioteca/:id',
        title: 'Texto — Dactilo',
        loadComponent: () =>
          import('./ui/pages/library/content-detail.component').then(
            (m) => m.ContentDetailComponent,
          ),
      },
      {
        path: 'practicar',
        title: 'Práctica — Dactilo',
        loadComponent: () =>
          import('./ui/pages/practice/practice.component').then((m) => m.PracticeComponent),
      },
      {
        path: 'progreso',
        title: 'Progreso — Dactilo',
        loadComponent: () =>
          import('./ui/pages/progress/progress.component').then((m) => m.ProgressComponent),
      },
      {
        path: 'ajustes',
        title: 'Ajustes — Dactilo',
        loadComponent: () =>
          import('./ui/pages/settings/settings.component').then((m) => m.SettingsComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
