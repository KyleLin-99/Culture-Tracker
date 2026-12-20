import { expect, openTab, test } from './fixtures';

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  const p = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

test('the Lab tab lists the bench screens and opens them', async ({ signedIn: page }) => {
  await page.goto('/');
  await openTab(page, 'Lab');
  for (const [name, path] of [['Batches and runs', /\/batches$/], ['Recipes', /\/recipes$/], ['Print labels', /\/labels$/], ['Contamination trace', /\/trace$/], ['Stats', /\/stats$/]] as const) {
    await expect(page.getByRole('button', { name }).filter({ visible: true })).toBeVisible();
    await page.getByRole('button', { name }).filter({ visible: true }).click();
    await expect(page).toHaveURL(path);
    await page.goBack();
  }
});

test('the More tab lists your lab and account, and opens them', async ({ signedIn: page }) => {
  await page.goto('/');
  await openTab(page, 'More');
  await expect(page.getByTestId('current-lab')).toHaveText("Kyle's Lab · KL · Owner");
  await expect(page.getByRole('button', { name: 'Back office' })).toHaveCount(0); // not an administrator
  for (const [name, path] of [['People', /\/people$/], ['Labs', /\/labs$/], ['Lab settings', /\/settings$/], ['Your account', /\/account$/], ['Send feedback', /\/feedback$/], ['About', /\/about$/]] as const) {
    await page.getByRole('button', { name }).filter({ visible: true }).click();
    await expect(page).toHaveURL(path);
    await page.goBack();
  }
});

test('Home shows what needs you today', async ({ signedIn: page, lab }) => {
  const row = (id: string, status: string) => ({
    id, strain_id: 'bo', strain_name: 'Blue Oyster', kind: 'transfer', medium: 'agar', generation: 1, made_on: daysAgo(10),
    status, contaminated: status === 'contaminated', batch_id: null, batch_code: null, run_id: null, run_code: null, recipe_family: null, recipe_name: null,
  });
  lab.statsRows.push(row('n-bad', 'contaminated'), row('n-ok', 'active'), row('n-full', 'active'));
  lab.checks.push({ id: 'ck-full', account_id: lab.items[0].account_id, item_id: 'n-full', checked_on: daysAgo(1), percent: 100, radius_mm: null, note: null, source: 'manual', created_at: `${daysAgo(1)}T12:00:00Z`, deleted_at: null });

  await page.goto('/');
  await expect(page.getByText('Needs you today')).toBeVisible();
  await expect(page.getByTestId('needs-backups')).toHaveAccessibleName('0 Backups due');
  await expect(page.getByTestId('needs-ready')).toHaveAccessibleName('1 Ready to use');
  // Contaminated turns into a button once there is something to trace.
  await page.getByRole('button', { name: '1 Contaminated' }).click();
  await expect(page).toHaveURL(/\/trace$/);
});

test('picking Morning switches to the light theme', async ({ signedIn: page }) => {
  const LIGHT_BG = 'rgb(244, 240, 232)';
  const DARK_BG = 'rgb(30, 26, 21)';
  const hasBg = (rgb: string) =>
    page.evaluate((c) => [...document.querySelectorAll('*')].some((el) => getComputedStyle(el).backgroundColor === c), rgb);

  await page.goto('/');
  await openTab(page, 'More');
  await page.getByRole('radio', { name: 'Forest floor' }).click();
  await expect.poll(() => hasBg(DARK_BG)).toBe(true);
  await page.getByRole('radio', { name: 'Morning' }).click();
  await expect.poll(() => hasBg(LIGHT_BG)).toBe(true);
  await expect.poll(() => hasBg(DARK_BG)).toBe(false);
});

test('signing out from More returns to the sign-in screen', async ({ signedIn: page }) => {
  await page.goto('/');
  await openTab(page, 'More');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Email me a code' })).toBeVisible();
});

test('retiring a culture asks to confirm first', async ({ signedIn: page, lab }) => {
  await page.goto('/items/t-2a');
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('button', { name: 'Retire' }).click();
  await page.getByRole('button', { name: 'Used up' }).click();
  expect(lab.rpcCalls.filter((c) => c.fn === 'set_item_status')).toHaveLength(0); // nothing sent yet
  await page.getByRole('button', { name: 'Mark used up' }).click();
  await expect.poll(() => lab.rpcCalls.filter((c) => c.fn === 'set_item_status').map((c) => c.body)).toMatchObject([{ p_item_id: 't-2a', p_status: 'used' }]);
});
