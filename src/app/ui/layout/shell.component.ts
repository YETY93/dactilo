import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { I18nService } from '../../infrastructure/i18n/i18n.service';
import { type UiKey } from '../../infrastructure/i18n/dictionaries';
import { ProgressService } from '../../application/services/progress.service';

type NavIcon = 'home' | 'lessons' | 'library' | 'progress' | 'settings';

interface NavItem {
  route: string;
  labelKey: UiKey;
  icon: NavIcon;
  exact?: boolean;
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellComponent {
  readonly i18n = inject(I18nService);
  readonly progress = inject(ProgressService);

  readonly navItems: NavItem[] = [
    { route: '/inicio', labelKey: 'nav.home', icon: 'home', exact: true },
    { route: '/lecciones', labelKey: 'nav.lessons', icon: 'lessons' },
    { route: '/biblioteca', labelKey: 'nav.library', icon: 'library' },
    { route: '/progreso', labelKey: 'nav.progress', icon: 'progress' },
    { route: '/ajustes', labelKey: 'nav.settings', icon: 'settings' },
  ];
}
