import { type Page } from '@playwright/test';

import { ACCOUNT_ID, expect, PNG_1X1, test } from './fixtures';

/** Taps a photo button and hands the browser's file chooser a tiny PNG. */
async function choosePhoto(page: Page, button: 'Choose photo' | 'Take photo' = 'Choose photo') {
  await page.getByRole('button', { name: 'Add photo' }).click();
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: button }).click(),
  ]);
  await chooser.setFiles({ name: 'plate.png', mimeType: 'image/png', buffer: Buffer.from(PNG_1X1, 'base64') });
}

test('photo buttons stay hidden while the flag is off', async ({ signedIn: page }) => {
  await page.goto('/items/t-1');
  await expect(page.getByText('History', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Choose photo' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Take photo' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add photo' })).toHaveCount(0);
});

test('with the flag on, a photo is shrunk, uploaded to the lab\'s folder and shown in the history', async ({ signedIn: page, lab }) => {
  lab.flags = ['photos'];
  await page.goto('/items/t-1');
  await choosePhoto(page);

  await expect(page.getByRole('img', { name: 'Culture photo' })).toBeVisible();
  const call = lab.rpcCalls.find((c) => c.fn === 'apply_photo')!.body as { p_id: string; p_item_id: string; p_photo_key: string };
  expect(call.p_item_id).toBe('t-1');
  expect(call.p_photo_key).toBe(`${ACCOUNT_ID}/${call.p_id}.jpg`);
  expect(lab.uploads).toEqual([call.p_photo_key]);
});

test('a photo can be removed, with a confirmation', async ({ signedIn: page, lab }) => {
  lab.flags = ['photos'];
  await page.goto('/items/t-1');
  await choosePhoto(page, 'Take photo');
  await expect(page.getByRole('img', { name: 'Culture photo' })).toBeVisible();

  await page.getByText('Remove', { exact: true }).click();
  await page.getByRole('button', { name: 'Keep' }).click();
  await expect(page.getByRole('img', { name: 'Culture photo' })).toBeVisible();

  await page.getByText('Remove', { exact: true }).click();
  await expect(page.getByText('Remove this photo?')).toBeVisible();
  await page.getByRole('button', { name: 'Remove photo' }).click();
  await expect(page.getByRole('img', { name: 'Culture photo' })).toHaveCount(0);
  expect(lab.rpcCalls.filter((c) => c.fn === 'remove_photo')).toHaveLength(1);
});

test('cancelling the picker adds nothing', async ({ signedIn: page, lab }) => {
  lab.flags = ['photos'];
  await page.goto('/items/t-1');
  await page.getByRole('button', { name: 'Add photo' }).click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Choose photo' }).click()]);
  await chooser.setFiles([]);
  await page.waitForTimeout(300);
  expect(lab.uploads).toEqual([]);
  expect(lab.rpcCalls.filter((c) => c.fn === 'apply_photo')).toHaveLength(0);
});

test('the plan limit reads as a sentence', async ({ signedIn: page, lab }) => {
  lab.flags = ['photos'];
  await page.route('**/rest/v1/rpc/apply_photo', (r) =>
    r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 'LM001', message: 'limit_reached:photos:300' }) }),
  );
  await page.goto('/items/t-1');
  await choosePhoto(page);
  await expect(page.getByText("You've reached your plan's limit for photos (300).", { exact: false })).toBeVisible();
});

test("a viewer sees the lab's photos but can't add or remove them", async ({ signedIn: page, lab }) => {
  lab.flags = ['photos'];
  lab.members.find((m) => m.role === 'owner')!.role = 'viewer';
  lab.events.push({
    id: 'ph-1', account_id: ACCOUNT_ID, item_id: 't-1', type: 'photo', note: 'day 3', contam_type: null,
    photo_key: `${ACCOUNT_ID}/ph-1.jpg`, occurred_at: '2026-11-24T10:00:00Z', deleted_at: null,
  });
  await page.goto('/items/t-1');
  await expect(page.getByRole('img', { name: 'Culture photo' })).toBeVisible();
  await expect(page.getByText('day 3')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Choose photo' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add photo' })).toHaveCount(0);
  await expect(page.getByText('Remove', { exact: true })).toHaveCount(0);
});
