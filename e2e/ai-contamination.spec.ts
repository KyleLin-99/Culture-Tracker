import { type Page } from '@playwright/test';

import { ACCOUNT_ID, expect, PNG_1X1, test } from './fixtures';

async function addPhoto(page: Page) {
  await page.getByRole('button', { name: 'Add photo' }).click();
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: 'Choose photo' }).click(),
  ]);
  await chooser.setFiles({ name: 'plate.png', mimeType: 'image/png', buffer: Buffer.from(PNG_1X1, 'base64') });
  await expect(page.getByRole('img', { name: 'Culture photo' })).toBeVisible();
}

test('no AI button while the flag is off', async ({ signedIn: page, lab }) => {
  lab.flags = ['photos'];
  await page.goto('/items/t-1');
  await addPhoto(page);
  await expect(page.getByRole('button', { name: 'Check for contamination' })).toHaveCount(0);
});

test('Claude suggests, the grower confirms, and marking the culture is only offered', async ({ signedIn: page, lab }) => {
  lab.flags = ['photos', 'ai_contamination'];
  await page.goto('/items/t-1');
  await addPhoto(page);

  await page.getByRole('button', { name: 'Check for contamination' }).click();
  await expect(page.getByText('Possible Trichoderma · 70%')).toBeVisible();
  await expect(page.getByText('Green patch at the lower edge.')).toBeVisible();
  expect(lab.rpcCalls.filter((c) => c.fn === 'analyze-photo')).toHaveLength(1);
  await expect(page.getByRole('button', { name: 'Check for contamination' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByText('Confirmed. Only a suggestion; you decide.')).toBeVisible();
  expect(lab.rpcCalls.find((c) => c.fn === 'set_analysis_verdict')?.body).toMatchObject({ p_verdict: 'confirmed' });

  // The usual form opens with the contaminant filled in; nothing has changed yet.
  await expect(page.getByLabel('Contaminant (optional)')).toHaveValue('Trichoderma');
  expect(lab.rpcCalls.filter((c) => c.fn === 'set_item_status')).toHaveLength(0);
  expect(lab.items.find((i) => i.id === 't-1')?.status).toBe('active');
});

test('rejecting records the answer and offers nothing', async ({ signedIn: page, lab }) => {
  lab.flags = ['photos', 'ai_contamination'];
  await page.goto('/items/t-1');
  await addPhoto(page);
  await page.getByRole('button', { name: 'Check for contamination' }).click();
  await page.getByRole('button', { name: 'Reject' }).click();
  await expect(page.getByText('Rejected. Only a suggestion; you decide.')).toBeVisible();
  expect(lab.rpcCalls.find((c) => c.fn === 'set_analysis_verdict')?.body).toMatchObject({ p_verdict: 'rejected' });
  await expect(page.getByLabel('Contaminant (optional)')).toHaveCount(0);
});

test("the daily cap reads as a sentence and the failed call isn't kept", async ({ signedIn: page, lab }) => {
  lab.flags = ['photos', 'ai_contamination'];
  await page.route('**/functions/v1/analyze-photo', (r) =>
    r.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: 'limit_reached:ai_calls_per_day:5', code: 'LM001' }) }),
  );
  await page.goto('/items/t-1');
  await addPhoto(page);
  await page.getByRole('button', { name: 'Check for contamination' }).click();
  await expect(page.getByText("You've reached your plan's limit for AI readings a day (5). Try again tomorrow", { exact: false })).toBeVisible();
  expect(lab.analyses).toHaveLength(0);
});

test('a viewer reads suggestions but can\'t ask for or answer them', async ({ signedIn: page, lab }) => {
  lab.flags = ['photos', 'ai_contamination'];
  lab.members.find((m) => m.role === 'owner')!.role = 'viewer';
  lab.events.push({
    id: 'ph-1', account_id: ACCOUNT_ID, item_id: 't-1', type: 'photo', note: null, contam_type: null,
    photo_key: `${ACCOUNT_ID}/ph-1.jpg`, occurred_at: '2026-11-24T10:00:00Z', deleted_at: null,
  });
  lab.analyses.push({
    id: 'an-9', event_id: 'ph-1', kind: 'contamination', model: 'm', prompt_version: 'v1',
    result: { contaminant: 'bacteria', confidence: 0.6, notes: 'Wet edge.' }, verdict: null, created_at: '2026-11-25T10:00:00Z',
  });
  await page.goto('/items/t-1');
  await expect(page.getByText('Possible Bacteria · 60%')).toBeVisible();
  await expect(page.getByText('Waiting for someone to confirm or reject it.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Confirm', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Check for contamination' })).toHaveCount(0);
});
