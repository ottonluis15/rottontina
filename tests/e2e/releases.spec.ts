import { test, expect } from '@playwright/test';

test('mostra a release ao reconectar e respeita o aviso dispensado e a preferência local', async ({ page, context }) => {
  let requests = 0;
  const api = 'https://api.github.com/repos/ottonluis15/rottontina/releases/latest';
  await page.route(api, async route => {
    requests++;
    await route.fulfill({ json: { tag_name: 'v99.0.0', draft: false, prerelease: false },
      headers: { 'access-control-allow-origin': '*' } });
  });
  await page.goto('/');
  await context.setOffline(true);
  await expect(page.locator('.data-table')).toBeVisible();
  const notice = page.getByRole('complementary', { name: 'Nova versão' });
  await page.waitForTimeout(1300);
  expect(requests).toBe(0);
  await context.setOffline(false);
  await expect(notice.getByRole('link')).toHaveAttribute('href',
    'https://github.com/ottonluis15/rottontina/releases/tag/v99.0.0');
  await notice.getByRole('button').click();
  await page.reload();
  await page.getByTitle('Abrir Configurações').click();
  await expect(notice).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Baixar v99.0.0' })).toBeVisible();
  const checkbox = page.getByLabel('Avisar quando houver uma nova versão');
  await checkbox.uncheck();
  await page.evaluate(() => localStorage.removeItem('rottontina:releases:checked'));
  await page.reload();
  await page.getByTitle('Abrir Configurações').click();
  await expect(checkbox).not.toBeChecked();
  await page.waitForTimeout(1300);
  expect(requests).toBe(1);
  await checkbox.check();
  await expect.poll(() => requests).toBe(2);
  await expect(notice).toHaveCount(0);
});
