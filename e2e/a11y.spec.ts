import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function completeOnboarding(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForURL(/#\/onboarding/);
  await page.getByRole('button', { name: 'Configurar' }).click();
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByRole('button', { name: 'Saltar y empezar' }).click();
  await expect(page).toHaveURL(/#\/inicio/);
}

async function scan(page: Page, label: string): Promise<void> {
  await page.waitForTimeout(300);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
    .analyze();
  const relevant = results.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  );
  if (relevant.length > 0) {
    console.log(
      `AXE ${label}:`,
      JSON.stringify(
        relevant.map((v) => ({
          id: v.id,
          impact: v.impact,
          help: v.help,
          nodes: v.nodes.map((n) => n.target.join(' ')),
        })),
        null,
        2,
      ),
    );
  }
  expect(
    relevant.map((v) => ({
      id: v.id,
      impact: v.impact,
      targets: v.nodes.map((n) => n.target.join(' ')),
    })),
    `Axe critical/serious violations on ${label}`,
  ).toEqual([]);
}

test('accesibilidad: onboarding, inicio, biblioteca, práctica, progreso y ajustes', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForURL(/#\/onboarding/);
  await scan(page, 'onboarding-welcome');
  await page.getByRole('button', { name: 'Configurar' }).click();
  await scan(page, 'onboarding-keyboard');
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await scan(page, 'onboarding-prefs');
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await scan(page, 'onboarding-calibrate');
  await page.getByRole('button', { name: 'Saltar y empezar' }).click();
  await expect(page).toHaveURL(/#\/inicio/);
  await page.waitForTimeout(300);
  await scan(page, 'home');

  await page.goto('/#/lecciones');
  await page.waitForTimeout(300);
  await scan(page, 'lessons');

  await page.goto('/#/biblioteca');
  await page.waitForTimeout(300);
  await scan(page, 'library');

  await page.locator('.library-card-link').first().click();
  await page.waitForTimeout(300);
  await scan(page, 'content-detail');

  await page.getByRole('button', { name: /Practicar párrafo 1/ }).click();
  await page.waitForTimeout(400);
  await scan(page, 'practice');

  await page.goto('/#/progreso');
  await page.waitForTimeout(400);
  await scan(page, 'progress');

  await page.goto('/#/ajustes');
  await page.waitForTimeout(500);
  await scan(page, 'settings');

  await page.goto('/#/biblioteca/agregar');
  await page.waitForTimeout(300);
  await scan(page, 'add-content');
});
