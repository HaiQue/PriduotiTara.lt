import { expect, test, type Page } from '@playwright/test';

/**
 * Visas verslo kelias per naršyklę:
 * paraiška → paskyra → užsakymas → pristatymas → pasidalijimas → išmoka.
 */
test.describe.configure({ mode: 'serial' });

let tempPassword = '';

async function loginAs(page: Page, email: string, password: string) {
  await page.goto('/prisijungti');
  await page.getByLabel('El. paštas').fill(email);
  await page.getByLabel('Slaptažodis').fill(password);
  await page.getByRole('button', { name: 'Prisijungti' }).click();
}

test('lankytojas pateikia paraišką', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Taros maišus');
  await page.getByLabel('Įmonės / vietos pavadinimas').fill('Baras E2E');
  await page.getByLabel('Kontaktinis asmuo').fill('Rūta');
  await page.getByLabel('El. paštas').fill('baras@e2e.lt');
  await page.getByLabel('Verslo tipas').selectOption('Baras');
  await page.getByRole('button', { name: 'Noriu išbandyti' }).click();
  await expect(page.getByText('Ačiū! Paraiška gauta.')).toBeVisible();
});

test('administratorius patvirtina paraišką ir sukuria paskyrą', async ({ page }) => {
  await loginAs(page, 'admin@e2e.lt', 'admin-e2e-pass');
  await expect(page.getByRole('heading', { name: 'Valdymo skydelis' })).toBeVisible();
  await page.getByRole('link', { name: /Klientai/ }).click();
  await page.getByRole('button', { name: 'Sukurti paskyrą' }).click();
  await page.getByLabel('Padalinio pavadinimas').fill('Centras');
  await page.getByLabel('Paėmimo adresas').fill('Pilies g. 1, Vilnius');
  await page.locator('form').getByRole('button', { name: 'Patvirtinti' }).click();
  const creds = page.locator('pre');
  await expect(creds).toContainText('baras@e2e.lt');
  tempPassword = (await creds.textContent())!.match(/Laikinas slaptažodis: (\S+)/)![1]!;
  expect(tempPassword.length).toBeGreaterThan(8);

  // Surinkėjas su IBAN
  await page.getByRole('link', { name: /Surinkėjai/ }).click();
  await page.getByRole('button', { name: 'Pridėti surinkėją' }).click();
  await page.getByLabel('Vardas, pavardės raidė').fill('Tomas K.');
  await page.getByLabel('IBAN', { exact: true }).fill('LT60 1010 0123 4567 8901');
  await page.getByRole('button', { name: 'Pridėti', exact: true }).click();
  await expect(page.getByRole('rowheader', { name: /Tomas K\./ })).toBeVisible();
  await page.getByLabel('Prisijungęs').check();
});

test('klientas užsako paėmimą', async ({ page }) => {
  await loginAs(page, 'baras@e2e.lt', tempPassword);
  await expect(page.getByRole('heading', { name: 'Užsakyti paėmimą' })).toBeVisible();
  await page.getByRole('button', { name: '7–10 maišų' }).click();
  await page.getByRole('button', { name: 'Kviesti surinkėją' }).click();
  await expect(page.getByText('Užsakymas priimtas!')).toBeVisible();
  await expect(page.getByText('Ieškome laisvo surinkėjo')).toBeVisible();
});

test('administratorius priskiria surinkėją ir įveda kvitą', async ({ page }) => {
  await loginAs(page, 'admin@e2e.lt', 'admin-e2e-pass');
  const row = page.getByRole('row', { name: /Baras E2E/ });
  await row.getByLabel(/Surinkėjas užsakymui/).selectOption({ label: 'Tomas K.' });
  await row.getByRole('button', { name: 'Priskirti' }).click();
  await expect(row.getByText('Surinkėjas priskirtas')).toBeVisible();
  await row.getByRole('button', { name: 'Įvesti kvitą' }).click();
  await row.getByLabel('Priduota vienetų pagal kvitą').fill('800');
  await row.getByLabel('Kvito numeris').fill('K-0001');
  await row.getByRole('button', { name: 'Priduota' }).click();
  await expect(page.getByRole('row', { name: /Baras E2E/ })).toHaveCount(0);
  await expect(page.getByText('80,00 €')).toBeVisible(); // užstato vertė mėnesio rodiklyje
});

test('klientas nustato pasidalijimą ir patvirtina', async ({ page }) => {
  await loginAs(page, 'baras@e2e.lt', tempPassword);
  await page.getByRole('link', { name: 'Pasidalijimas' }).click();
  await expect(page.getByText('40,00 €').first()).toBeVisible();

  await page.getByLabel('Darbuotojas pats įves savo IBAN').uncheck();
  await page.getByLabel('Vardas ir pavardė').fill('Rūta Jankauskienė');
  await page.getByLabel('IBAN', { exact: true }).fill('LT12 1000 0111 0100 1000');
  await page.getByRole('button', { name: 'Pridėti', exact: true }).click();
  await expect(page.getByText('LT•• •••• •••• •••• 1000')).toBeVisible();

  await page.getByLabel('Darbuotojas pats įves savo IBAN').check();
  await page.getByLabel('Vardas ir pavardė').fill('Darius Petrauskas');
  await page.getByRole('button', { name: 'Pridėti ir gauti nuorodą' }).click();
  await expect(page.getByText('Laukiama IBAN')).toBeVisible();
  await expect(page.getByText('Negalima patvirtinti: Trūksta 1 gavėjo IBAN.')).toBeVisible();

  // Antras gavėjas pašalinamas – lieka vienas, gaunantis visą sumą.
  await page.getByRole('button', { name: 'Pašalinti Darius Petrauskas' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Pašalinti' }).click();
  await expect(page.getByText('Laukiama IBAN')).toHaveCount(0);

  await page.getByRole('button', { name: 'Patvirtinti pasidalijimą' }).click();
  await expect(page.getByText(/Pasidalijimas patvirtintas/)).toBeVisible();
});

test('administratorius pažymi išmokas pervestomis', async ({ page }) => {
  await loginAs(page, 'admin@e2e.lt', 'admin-e2e-pass');
  await page.getByRole('link', { name: /Išmokos/ }).click();
  await page.getByLabel('Pasirinkti Baras E2E').check();
  await page.getByRole('tab', { name: /Surinkėjams/ }).click();
  await page.getByLabel('Pasirinkti Tomas K.').check();
  await expect(page.getByText('80,00 €').first()).toBeVisible();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Eksportuoti SEPA failą' }).click();
  expect((await download).suggestedFilename()).toMatch(/priduotitara-ismokos-\d{4}-\d{2}\.xml/);

  await page.getByRole('button', { name: 'Pažymėti pasirinktas pervestomis' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Taip, pervesta' }).click();
  await expect(page.getByText('Pažymėta pervesta: 2 pervedimai.')).toBeVisible();
});
