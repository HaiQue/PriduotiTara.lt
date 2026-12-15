import { expect, test } from '@playwright/test';

/** Savarankiška registracija → laukia patvirtinimo → administratorius patvirtina → galima užsakyti. */
test('verslas užsiregistruoja pats ir po patvirtinimo gali užsakyti', async ({ browser }) => {
  const client = await browser.newPage();
  await client.goto('/');
  await client.getByRole('banner').getByRole('link', { name: 'Registruotis' }).click();
  await expect(client.getByRole('heading', { name: 'Registracija verslui' })).toBeVisible();

  // Tuščia forma – klaidos prie laukų.
  await client.getByRole('button', { name: 'Sukurti paskyrą' }).click();
  await expect(client.getByText('Reikia sutikti su sąlygomis')).toBeVisible();

  await client.getByLabel('Įmonės / vietos pavadinimas').fill('Kavinė „Registracija“');
  await client.getByLabel('Tipas').selectOption('Kavinė');
  await client.getByLabel('Paėmimo adresas').fill('Vokiečių g. 2, Vilnius');
  await client.getByLabel('Jūsų vardas').fill('Greta');
  await client.getByLabel('Telefonas').fill('+37069999999');
  await client.getByLabel('El. paštas').fill('kavine@registracija.lt');
  await client.getByLabel('Slaptažodis').fill('mano-slaptas-1');
  await client.getByLabel(/Sutinku su/).check();
  await client.getByRole('button', { name: 'Sukurti paskyrą' }).click();

  await expect(client).toHaveURL(/\/klientas$/);
  await expect(client.getByText('Paskyra laukia patvirtinimo.')).toBeVisible();
  await expect(client.getByRole('button', { name: 'Kviesti surinkėją' })).toBeDisabled();

  const admin = await browser.newPage();
  await admin.goto('/prisijungti');
  await admin.getByLabel('El. paštas').fill('admin@e2e.lt');
  await admin.getByLabel('Slaptažodis').fill('admin-e2e-pass');
  await admin.getByRole('button', { name: 'Prisijungti' }).click();
  await admin.getByRole('link', { name: /Klientai/ }).click();
  const row = admin.getByRole('row', { name: /Kavinė „Registracija“/ });
  await expect(row.getByText(/Laukia patvirtinimo/)).toBeVisible();
  await row.getByRole('button', { name: 'Patvirtinti' }).click();
  await expect(row.getByText(/Laukia patvirtinimo/)).toHaveCount(0);

  await client.reload();
  await expect(client.getByText('Paskyra laukia patvirtinimo.')).toHaveCount(0);
  await client.getByRole('button', { name: 'Kviesti surinkėją' }).click();
  await expect(client.getByText('Užsakymas priimtas!')).toBeVisible();
});

test('norintis tapti surinkėju užpildo anketą', async ({ page }) => {
  await page.goto('/#surinkejams');
  await page.getByRole('button', { name: 'Tapti surinkėju' }).click();
  const form = page.getByRole('form', { name: 'Surinkėjo anketa' });
  await form.getByLabel('Vardas').fill('Mantas S.');
  await form.getByLabel('Telefonas').fill('+37062222222');
  await form.getByRole('button', { name: 'Siųsti' }).click();
  await expect(page.getByText('Ačiū! Paskambinsime')).toBeVisible();
});
