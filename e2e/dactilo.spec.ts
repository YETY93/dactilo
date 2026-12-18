import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';

async function completeOnboarding(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForURL(/#\/onboarding/);
  await page.getByRole('button', { name: 'Configurar' }).click();
  await expect(page.locator('h1')).toHaveText('Tu teclado');
  await expect(page.locator('.kb-key')).toHaveCount(101);
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await expect(page.locator('h1')).toHaveText('A tu manera');
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await expect(page.locator('h1')).toHaveText('¿Calibramos tu punto de partida?');
  await page.getByRole('button', { name: 'Saltar y empezar' }).click();
  await expect(page).toHaveURL(/#\/inicio/);
  await expect(page.locator('h1')).toHaveText('Hola de nuevo');
}

test('onboarding, inicio y biblioteca bilingüe', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await completeOnboarding(page);
  await expect(page.locator('.quick-card')).toHaveCount(5);
  await page.getByRole('link', { name: 'Biblioteca', exact: true }).first().click();
  await expect(page).toHaveURL(/#\/biblioteca/);
  await expect(page.locator('.library-card')).toHaveCount(22);
  await page.getByRole('button', { name: /Arquitectura/ }).click();
  await expect(page.locator('.library-card')).toHaveCount(16);
  await page.locator('.library-card-link').first().click();
  await expect(page.locator('h1')).toContainText('arquitectura de software');
  await expect(page.getByRole('button', { name: 'Ver traducción' })).toBeVisible();
  await page.getByRole('button', { name: 'Ver traducción' }).click();
  await expect(page.locator('.paragraph-translation')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('lección guiada guarda progreso y desbloquea la siguiente', async ({ page }) => {
  await completeOnboarding(page);
  await page.locator('.quick-card.primary-card').click();
  await expect(page).toHaveURL(/#\/practicar/);
  await expect(page.locator('h1')).toHaveText('Fila base: ASDF JKL;');
  const target = await page.locator('.typing-text').innerText();
  await page.keyboard.type(target, { delay: 42 });
  await expect(page.locator('h1').first()).toHaveText('Sesión completada');
  await expect(page.getByText('Sesión guardada en tu progreso local.')).toBeVisible();
  await page.getByRole('link', { name: /Volver a lecciones/ }).click();
  await expect(page).toHaveURL(/#\/lecciones/);
  const first = page.locator('.lesson-card').first();
  await expect(first).toContainText('Superada');
  const second = page.locator('.lesson-card').nth(1);
  await expect(second).not.toHaveClass(/is-locked/);
  await expect(second.getByRole('button', { name: 'Practicar' })).toBeVisible();
});

test('practicar solo lo fallado vuelve a capturar el teclado', async ({ page }) => {
  await completeOnboarding(page);
  await page.locator('.quick-card.primary-card').click();
  await expect(page).toHaveURL(/#\/practicar/);
  await expect(page.locator('h1')).toHaveText('Fila base: ASDF JKL;');
  const target = await page.locator('.typing-text').innerText();

  // One wrong key makes the session record a failed word.
  await page.keyboard.press('z');
  await page.keyboard.type(target, { delay: 8 });
  await expect(page.locator('h1').first()).toHaveText('Sesión completada');

  const failedButton = page.getByRole('button', { name: 'Practicar solo lo fallado' });
  await expect(failedButton).toBeVisible();
  await failedButton.click();
  await expect(page.locator('h1').first()).toHaveText('Practicar solo lo fallado');
  await expect(page.locator('.typing-input')).toBeFocused();

  // The fresh practice input must be wired to the input router again.
  const retryTarget = await page.locator('.typing-text').innerText();
  const firstChar = Array.from(retryTarget.trim())[0]!;
  await page.keyboard.type(firstChar);
  await expect(page.locator('.typing-text .ch-correct')).toHaveCount(1);
  await expect(page.locator('.live-metric').filter({ hasText: 'Errores' })).toContainText('0');
});

test('el riel de dedos guía sin manos y las manos son opcionales', async ({ page }) => {
  await completeOnboarding(page);
  await page.locator('.quick-card.primary-card').click();
  await expect(page).toHaveURL(/#\/practicar/);

  // Default (no hands): the finger rail and fingertip token show left pinky on "a".
  await expect(page.locator('.kb-hand-finger')).toHaveCount(0);
  const railPinky = page.locator('.finger-pill[data-finger-id="pinky-left"]');
  const railRing = page.locator('.finger-pill[data-finger-id="ring-left"]');
  await expect(railPinky).toHaveAttribute('data-target-key', 'KeyA');
  await expect(railPinky).toHaveClass(/is-active/);
  await expect(railRing).toHaveAttribute('data-target-key', 'KeyS');
  const tokenPinky = page.locator('.kb-finger-token-group[data-finger="pinky-left"]');
  await expect(tokenPinky).toHaveAttribute('data-target-key', 'KeyA');

  await page.keyboard.press('a');
  await expect(page.locator('.next-key-chip kbd')).toHaveText('s');
  await expect(railRing).toHaveClass(/is-active/);
  await expect(railRing).toHaveAttribute('data-target-key', 'KeyS');
  await expect(page.locator('.kb-finger-token-group[data-finger="ring-left"]')).toHaveAttribute(
    'data-target-key',
    'KeyS',
  );

  // Hands are an optional overlay; show them from the practice guide.
  await page.getByRole('button', { name: 'Mostrar manos' }).click();
  await expect(page.locator('.typing-input')).toBeFocused();
  await expect(page.locator('.kb-hand-finger')).toHaveCount(10);
  await expect(page.locator('.kb-finger-token-group')).toHaveCount(0);
  const leftPinky = page.locator('.kb-hand-finger[data-finger="pinky-left"]');
  const leftRing = page.locator('.kb-hand-finger[data-finger="ring-left"]');
  await expect(leftPinky).toHaveAttribute('data-target-key', 'KeyA');
  await expect(leftRing).toHaveAttribute('data-target-key', 'KeyS');
  await expect(leftRing).toHaveClass(/is-active/);

  // A wrong physical key moves its assigned finger during the press feedback.
  await page.keyboard.down('z');
  await expect(leftPinky).toHaveAttribute('data-target-key', 'KeyZ');
  await expect(leftPinky).toHaveClass(/is-pressed/);
  await page.keyboard.up('z');

  await page.getByRole('button', { name: 'Ocultar manos' }).click();
  await expect(page.locator('.kb-hand-finger')).toHaveCount(0);

  // Hiding persists after a reload and can be changed from Settings.
  await page.goto('/#/inicio');
  await page.locator('.quick-card.primary-card').click();
  await expect(page.locator('.kb-hand-finger')).toHaveCount(0);
  await page.goto('/#/ajustes');
  await expect(page.locator('#set-hands')).toHaveValue('hidden');
  await page.locator('#set-hands').selectOption('always');
  await page.goto('/#/inicio');
  await page.locator('.quick-card.primary-card').click();
  await expect(page.locator('.kb-hand-finger')).toHaveCount(10);
});

test('onboarding: la preferencia de manos se aplica y persiste', async ({ page }) => {
  await page.goto('/');
  await page.waitForURL(/#\/onboarding/);
  await page.getByRole('button', { name: 'Configurar' }).click();
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await expect(page.getByRole('button', { name: 'Ocultas (recomendado)' })).toHaveClass(/active/);
  await page.getByRole('button', { name: 'Siempre', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Siempre', exact: true })).toHaveClass(/active/);
  await page.getByRole('button', { name: 'Ocultas (recomendado)' }).click();
  await expect(page.getByRole('button', { name: 'Ocultas (recomendado)' })).toHaveClass(/active/);
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByRole('button', { name: 'Saltar y empezar' }).click();
  await expect(page).toHaveURL(/#\/inicio/);
  await page.locator('.quick-card.primary-card').click();
  await expect(page.locator('.kb-hand-finger')).toHaveCount(0);
});

test('texto técnico con traducción bajo demanda, baseline y progreso', async ({ page }) => {
  await completeOnboarding(page);
  await page.getByRole('link', { name: 'Biblioteca', exact: true }).first().click();
  await page.locator('.library-card-link').first().click();
  await page.getByRole('button', { name: /Practicar párrafo 1/ }).click();
  await expect(page).toHaveURL(/#\/practicar/);
  await expect(page.locator('.typing-input')).toBeFocused();

  const target = await page.locator('.typing-text').innerText();
  await page.keyboard.type(target.slice(0, 1));
  await expect(page.locator('.typing-text .ch-correct')).toHaveCount(1);

  // F2 while running pauses and shows translation; F2 again resumes and hides it.
  await page.keyboard.press('F2');
  await expect(page.locator('.translation-panel')).toBeVisible();
  await expect(page.locator('.pause-overlay')).toBeVisible();
  await page.keyboard.press('F2');
  await expect(page.locator('.translation-panel')).toHaveCount(0);
  await expect(page.locator('.pause-overlay')).toHaveCount(0);

  await page.keyboard.type(target.slice(1), { delay: 18 });
  await expect(page.locator('h1').first()).toHaveText('Sesión completada');
  await expect(page.getByText('Sesión guardada en tu progreso local.')).toBeVisible();

  await page.getByRole('link', { name: 'Progreso', exact: true }).first().click();
  await expect(page.locator('h1')).toHaveText('Progreso');
  await expect(page.locator('.history-card tbody tr')).toHaveCount(1);
  const overview = await page.locator('.overview-grid').innerText();
  expect(overview).toContain('Baseline técnico');
  expect(overview).not.toContain('Se registra con tu primer texto técnico completado.');
});

test('drill de español: ayuda Alt+164 y resolución del código Alt', async ({ page }) => {
  await completeOnboarding(page);
  await page.getByRole('link', { name: 'Lecciones', exact: true }).first().click();
  const spanish = page.locator('.drill-card').filter({ hasText: 'Español: ñ y Ñ' });
  await spanish.getByRole('button', { name: 'Practicar' }).click();
  await expect(page.locator('h1')).toHaveText('Español: ñ y Ñ');
  await expect(page.locator('.typing-input')).toBeFocused();
  await page.keyboard.type('ma', { delay: 25 });
  await expect(page.locator('.alt-hint')).toContainText('Alt+164');
  await page.evaluate(() => {
    const input = document.querySelector<HTMLInputElement>('.typing-input');
    if (!input) throw new Error('input not found');
    const fire = (type: string, init: KeyboardEventInit) =>
      input.dispatchEvent(new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init }));
    fire('keydown', { key: 'Alt', code: 'AltLeft', altKey: true });
    fire('keydown', { key: '1', code: 'Numpad1', altKey: true });
    fire('keydown', { key: '6', code: 'Numpad6', altKey: true });
    fire('keydown', { key: '4', code: 'Numpad4', altKey: true });
    fire('keyup', { key: 'Alt', code: 'AltLeft', altKey: false });
  });
  await expect(page.locator('.next-key-chip kbd')).toHaveText('a');
  await expect(page.locator('.live-metric').filter({ hasText: 'Errores' })).toContainText('0');
});

test('añadir texto, importar JSON, exportar respaldo y restaurar', async ({ page }) => {
  page.on('dialog', (dialog) => void dialog.accept());
  await completeOnboarding(page);
  await page.goto('/#/biblioteca/agregar');
  await page.getByRole('button', { name: 'Pegar texto' }).click();
  await page.locator('#paste-title').fill('Mi texto de prueba');
  await page
    .locator('#paste-body')
    .fill('The quick brown fox jumps over the lazy dog. This is a custom practice text.');
  await page.getByRole('button', { name: 'Guardar y practicar' }).click();
  await expect(page).toHaveURL(/#\/practicar/);
  await expect(page.locator('h1')).toHaveText('Mi texto de prueba');

  await page.goto('/#/biblioteca/agregar');
  await page.getByRole('button', { name: 'Importar JSON' }).click();
  const bundle = {
    schema: 'ContentTextBundle@1',
    texts: [
      {
        id: 'custom-import-test',
        title: 'Imported Practice Text',
        language: 'en',
        level: 'beginner',
        difficulty: 1,
        topic: 'general',
        tags: ['test'],
        source: { name: 'Test', license: 'CC0-1.0' },
        segments: [
          {
            index: 0,
            en: 'This text was imported from a JSON bundle.',
            es: 'Este texto se importó desde un bundle JSON.',
          },
        ],
        glossary: [],
      },
    ],
  };
  await page.locator('#json-text').fill(JSON.stringify(bundle));
  await page.getByRole('button', { name: 'Vista previa' }).click();
  await expect(page.locator('.notice-success')).toContainText('1 textos');
  await page.getByRole('button', { name: 'Importar textos' }).click();
  await expect(page).toHaveURL(/#\/biblioteca/);
  await expect(page.locator('.library-card')).toHaveCount(24);

  await page.goto('/#/ajustes');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exportar respaldo JSON' }).click(),
  ]);
  const filePath = await download.path();
  expect(filePath).toBeTruthy();
  const backup = JSON.parse(fs.readFileSync(filePath as string, 'utf8')) as {
    format: string;
    checksum: string;
    data: { contentTexts: unknown[]; sessions: unknown[] };
  };
  expect(backup.format).toBe('dactilo-backup@1');
  expect(backup.checksum).toMatch(/^[a-f0-9]{64}$/);
  expect(backup.data.contentTexts).toHaveLength(2);

  // Reset progress (also removes custom texts), then restore with replace.
  await page.locator('.reset-row input').fill('BORRAR');
  await page.getByRole('button', { name: 'Borrar progreso' }).click();
  await expect(page.getByText('Progreso borrado.')).toBeVisible();
  await page.goto('/#/biblioteca');
  await expect(page.locator('.library-card')).toHaveCount(22);

  await page.goto('/#/ajustes');
  await page.locator('#import-mode').selectOption('replace');
  await page.locator('#import-file').setInputFiles(filePath as string);
  await page.getByRole('button', { name: 'Importar respaldo', exact: true }).last().click();
  await expect(page.getByText(/Respaldo importado/)).toBeVisible();
  await page.goto('/#/biblioteca');
  await expect(page.locator('.library-card')).toHaveCount(24);

  // Merge the same backup twice: idempotent, no duplicated texts.
  await page.goto('/#/ajustes');
  await page.locator('#import-mode').selectOption('merge');
  for (let i = 0; i < 2; i++) {
    await page.locator('#import-file').setInputFiles(filePath as string);
    await page.getByRole('button', { name: 'Importar respaldo', exact: true }).last().click();
    await expect(page.locator('#import-file')).toHaveValue('');
  }
  await page.goto('/#/biblioteca');
  await expect(page.locator('.library-card')).toHaveCount(24);
});
