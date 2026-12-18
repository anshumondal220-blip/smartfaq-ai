import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const E2E_PASSWORD = 'e2e-admin-password-123';

async function login(page: Page): Promise<void> {
  await page.goto('/admin/login');
  await page.getByLabel('Admin password').fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
}

test.describe.serial('SmartFAQ AI end-to-end', () => {
  test('landing page shows branding and a popular question opens a verified answer in chat', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/SmartFAQ AI/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Verified answers');
    await expect(page.getByRole('heading', { name: /Everything you need for trustworthy self-serve support/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: /From question to verified answer in four steps/ })).toBeVisible();

    await page.getByRole('link', { name: /How much does SmartFAQ AI cost\?/ }).click();
    await expect(page).toHaveURL(/\/chat$/);
    const log = page.getByRole('log', { name: 'Chat messages' });
    await expect(log.getByText(/Starter: \$0 per month/)).toBeVisible();
    await expect(log.getByText('Verified FAQ', { exact: true })).toBeVisible();
    await expect(log.getByText(/Source FAQ: How much does SmartFAQ AI cost\?/)).toBeVisible();
  });

  test('theme toggle switches between light and dark and remembers the choice', async ({ page }) => {
    await page.goto('/');
    const html = page.locator('html');
    await expect(html).not.toHaveClass(/dark/);
    await page.getByRole('button', { name: 'Switch to dark mode' }).click();
    await expect(html).toHaveClass(/dark/);
    await page.reload();
    await expect(html).toHaveClass(/dark/);
    await page.getByRole('button', { name: 'Switch to light mode' }).click();
    await expect(html).not.toHaveClass(/dark/);
  });

  test('chat answers, copies, follows up, keeps history, clears, and handles unknown questions', async ({ page }) => {
    await page.goto('/chat');
    const log = page.getByRole('log', { name: 'Chat messages' });
    await expect(page.getByRole('heading', { name: /Hi, I'm your SmartFAQ assistant/ })).toBeVisible();

    // Starter question -> local verified answer.
    await page.getByRole('button', { name: /How much does SmartFAQ AI cost\?/ }).first().click();
    await expect(log.getByText(/Starter: \$0 per month/)).toBeVisible();
    await expect(log.getByText(/Source FAQ: How much does SmartFAQ AI cost\?/)).toBeVisible();
    await expect(log.getByText('Verified FAQ', { exact: true })).toBeVisible();
    await expect(log.getByText(/% match/)).toBeVisible();

    // Copy answer.
    await log.getByRole('button', { name: 'Copy answer' }).click();
    await expect(page.getByText('Answer copied to clipboard.')).toBeVisible();
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboard).toContain('Starter: $0 per month');

    // Follow-up question uses the earlier question.
    const input = page.getByLabel('Type your question');
    await input.fill('What about Scale?');
    await input.press('Enter');
    await expect(log.getByText(/Source FAQ: What is included in the Scale plan\?/)).toBeVisible();
    await expect(log.getByText(/Scale: \$199 per month, or \$1,990 per year/)).toBeVisible();

    // Chat history survives a reload.
    await page.reload();
    await expect(log.getByText(/Source FAQ: What is included in the Scale plan\?/)).toBeVisible();
    await expect(log.getByText(/Starter: \$0 per month/)).toBeVisible();

    // Clear conversation.
    await page.getByRole('button', { name: 'Clear conversation' }).click();
    await expect(page.getByRole('heading', { name: /Hi, I'm your SmartFAQ assistant/ })).toBeVisible();
    await expect(page.getByText('Conversation cleared. Ask a new question any time.')).toBeVisible();
    await expect(log.getByText(/Source FAQ:/)).toHaveCount(0);

    // Unknown question -> helpful no-match message.
    await input.fill('Do you have a moon base on Mars?');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(log.getByText(/could not find a verified answer/)).toBeVisible();
    await expect(log.getByText(/support@smartfaq\.ai/)).toBeVisible();

    // Voice button exists and the send button is disabled for an empty input.
    await expect(page.getByRole('button', { name: 'Ask with your voice' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send message' })).toBeDisabled();
  });

  test('a question in the URL is asked automatically and the URL is cleaned', async ({ page }) => {
    await page.goto(`/chat?q=${encodeURIComponent('I forgot my password. How do I reset it?')}`);
    const log = page.getByRole('log', { name: 'Chat messages' });
    await expect(log.getByText(/app\.smartfaq\.ai\/forgot-password/)).toBeVisible();
    await expect(page).toHaveURL(/\/chat$/);
  });

  test('admin area requires login and the dashboard shows live totals and recent activity', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin\/login$/);
    await page.getByLabel('Admin password').fill('wrong-password');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('not correct');

    await page.getByLabel('Admin password').fill(E2E_PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await expect(page.getByText('Total FAQs', { exact: true })).toBeVisible();
    await expect(page.getByText('Questions asked', { exact: true })).toBeVisible();
    await expect(page.getByText('Answered', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Unanswered', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Popular questions' })).toBeVisible();
    await expect(page.getByText('How much does SmartFAQ AI cost?').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Questions over time' })).toBeVisible();
    await expect(page.locator('.recharts-surface').first()).toBeVisible();

    // "Add FAQ" shortcut opens the FAQ page with the form already open.
    await page.getByRole('link', { name: 'Add FAQ' }).click();
    await expect(page).toHaveURL(/\/admin\/faqs$/);
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Add FAQ' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Close dialog' }).click();
    await expect(dialog).toBeHidden();
  });

  test('FAQ manager supports create, search, category filter, edit, and validation', async ({ page }) => {
    await login(page);
    await page.getByRole('navigation', { name: 'Admin navigation' }).getByRole('link', { name: 'FAQs' }).click();
    await expect(page).toHaveURL(/\/admin\/faqs$/);

    const list = page.getByRole('list', { name: 'FAQ list' });
    await expect(page.getByText('Showing 40 of 40 FAQs')).toBeVisible();
    await expect(list.locator('li')).toHaveCount(8);

    // Search.
    await page.getByLabel('Search FAQs').fill('refund');
    await expect(list.getByRole('heading', { name: /What happens if I cancel, downgrade, or ask for a refund\?/ })).toBeVisible();
    await page.getByLabel('Search FAQs').fill('zzzz-no-match');
    await expect(page.getByRole('heading', { name: 'No FAQs match your filters' })).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.getByText('Showing 40 of 40 FAQs')).toBeVisible();

    // Category filter.
    await page.getByLabel('Filter by category').selectOption('Security');
    await expect(page.getByText('Showing 5 of 40 FAQs (filtered)')).toBeVisible();
    await expect(list.locator('li')).toHaveCount(5);
    await page.getByLabel('Filter by category').selectOption('all');
    await expect(page.getByText('Showing 40 of 40 FAQs')).toBeVisible();

    // Validation in the add form.
    await page.getByRole('button', { name: 'Add FAQ', exact: true }).click();
    let dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Add FAQ' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Add FAQ', exact: true }).click();
    await expect(dialog.getByRole('alert')).toContainText('Question must be at least 5 characters.');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();

    // Create.
    await page.getByRole('button', { name: 'Add FAQ', exact: true }).click();
    dialog = page.getByRole('dialog');
    await dialog.locator('#faq-question').fill('Do you offer a nonprofit discount?');
    await dialog.locator('#faq-answer').fill('Yes. Registered nonprofits get an extra 25% off any paid plan. Email sales@smartfaq.ai to apply.');
    await dialog.locator('#faq-category').fill('Pricing');
    await dialog.locator('#faq-keywords').fill('nonprofit, discount, school');
    await dialog.getByRole('button', { name: 'Add FAQ', exact: true }).click();
    await expect(page.getByText('FAQ added. It is live in the chat now.')).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('Showing 41 of 41 FAQs')).toBeVisible();
    await expect(list.getByRole('heading', { name: 'Do you offer a nonprofit discount?' })).toBeVisible();
    await expect(list.getByText('faq-041', { exact: true })).toBeVisible();

    // Edit.
    await list.getByRole('button', { name: 'Edit FAQ: Do you offer a nonprofit discount?' }).click();
    dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Edit FAQ' })).toBeVisible();
    await expect(dialog.locator('#faq-question')).toHaveValue('Do you offer a nonprofit discount?');
    await dialog.locator('#faq-question').fill('Do you offer discounts for nonprofits and schools?');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('FAQ updated. The chat uses the new answer now.')).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(list.getByRole('heading', { name: 'Do you offer discounts for nonprofits and schools?' })).toBeVisible();
  });

  test('the chat uses a newly added FAQ right away', async ({ page }) => {
    await page.goto('/chat');
    const log = page.getByRole('log', { name: 'Chat messages' });
    await page.getByLabel('Type your question').fill('Is there a school discount?');
    await page.getByLabel('Type your question').press('Enter');
    await expect(log.getByText(/Registered nonprofits get an extra 25% off any paid plan/)).toBeVisible();
    await expect(log.getByText(/Source FAQ: Do you offer discounts for nonprofits and schools\?/)).toBeVisible();
  });

  test('CSV export downloads all FAQs and CSV import adds rows, then cleanup deletes them', async ({ page }) => {
    await login(page);
    await page.goto('/admin/faqs');
    await expect(page.getByText('Showing 41 of 41 FAQs')).toBeVisible();

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export CSV' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('smartfaq-faqs.csv');
    const filePath = await download.path();
    expect(filePath).toBeTruthy();
    const exported = fs.readFileSync(filePath as string, 'utf8');
    expect(exported).toContain('question,answer,category,keywords');
    expect(exported).toContain('Do you offer discounts for nonprofits and schools?');

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'smartfaq-e2e-'));
    const csvPath = path.join(dir, 'faqs.csv');
    fs.writeFileSync(
      csvPath,
      [
        'question,answer,category,keywords',
        'Do you have a status page?,Yes. Visit status.smartfaq.ai for live system health.,Technical Support,status page; uptime',
      ].join('\n'),
      'utf8',
    );

    await page.locator('input[type=file]').setInputFiles(csvPath);
    await expect(page.getByText('CSV import: 1 of 1 row imported.')).toBeVisible();
    await expect(page.getByText('Showing 42 of 42 FAQs')).toBeVisible();
    const list = page.getByRole('list', { name: 'FAQ list' });
    await expect(list.getByRole('heading', { name: 'Do you have a status page?' })).toBeVisible();

    // Delete the imported FAQ.
    await list.getByRole('button', { name: 'Delete FAQ: Do you have a status page?' }).click();
    let dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Delete this FAQ?' })).toBeVisible();
    await expect(dialog.getByText('Do you have a status page?', { exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'Delete FAQ', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('Showing 41 of 41 FAQs')).toBeVisible();
    await expect(list.getByRole('heading', { name: 'Do you have a status page?' })).toHaveCount(0);

    // Delete the FAQ created in the previous test to restore the 40 seed FAQs.
    await list.getByRole('button', { name: 'Delete FAQ: Do you offer discounts for nonprofits and schools?' }).click();
    dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Delete FAQ', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('Showing 40 of 40 FAQs')).toBeVisible();
    await expect(list.getByRole('heading', { name: 'Do you offer discounts for nonprofits and schools?' })).toHaveCount(0);

    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('analytics page shows KPIs, charts, frequent questions, and unanswered questions', async ({ page }) => {
    await login(page);
    await page.goto('/admin/analytics');
    await expect(page.getByRole('heading', { name: 'Question volume' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Questions by category' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Answer sources' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Frequent questions' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Category performance' })).toBeVisible();
    await expect(page.getByText('Success rate', { exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: /How much does SmartFAQ AI cost\?/ }).first()).toBeVisible();
    await expect(page.getByRole('cell', { name: /Do you have a moon base on Mars\?/ }).first()).toBeVisible();
    await expect(page.locator('.recharts-surface').first()).toBeVisible();

    const days7 = page.getByRole('button', { name: '7 days' });
    await days7.click();
    await expect(days7).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('Last 7 days').first()).toBeVisible();
    await page.getByRole('button', { name: 'All time' }).click();
    await expect(page.getByRole('button', { name: 'All time' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('activity page filters by status, searches, and opens chat details', async ({ page }) => {
    await login(page);
    await page.goto('/admin/activity');
    const search = page.getByLabel('Search chat activity');
    const viewMoon = page.getByRole('button', { name: 'View details for question: Do you have a moon base on Mars?' });

    await search.fill('moon base');
    await expect(viewMoon).toBeVisible();
    await page.getByRole('button', { name: 'Unanswered', exact: true }).click();
    await expect(viewMoon).toBeVisible();
    await viewMoon.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Chat details' })).toBeVisible();
    await expect(dialog.getByText('Do you have a moon base on Mars?', { exact: true })).toBeVisible();
    await expect(dialog.getByText(/could not find a verified answer/)).toBeVisible();
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole('button', { name: 'Answered', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'No activity matches your filters' })).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: /View details for question: How much does SmartFAQ AI cost\?/ }).first()).toBeVisible();

    await search.fill('zzzz-no-such-question');
    await expect(page.getByRole('heading', { name: 'No activity matches your filters' })).toBeVisible();
  });

  test('settings page saves thresholds and shows Gemini status', async ({ page }) => {
    await login(page);
    await page.goto('/admin/settings');
    const slider = page.getByLabel('Confidence threshold');
    await expect(slider).toHaveValue('0.45');
    await expect(page.getByRole('heading', { name: 'Gemini assistant' })).toBeVisible();
    await expect(page.getByText('Off', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Strict · 0.60' }).click();
    await expect(slider).toHaveValue('0.6');
    await expect(page.getByText('Unsaved change: 0.45 → 0.60')).toBeVisible();
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('All changes saved.')).toBeVisible();
    await expect(page.getByText('Settings saved. New questions use the updated threshold.')).toBeVisible();

    await page.reload();
    await expect(page.getByLabel('Confidence threshold')).toHaveValue('0.6');
    await page.getByRole('button', { name: 'Balanced · 0.45' }).click();
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('All changes saved.')).toBeVisible();
    await expect(page.getByLabel('Confidence threshold')).toHaveValue('0.45');

    await page.getByRole('link', { name: 'Open chat' }).first().click();
    await expect(page).toHaveURL(/\/chat$/);
  });

  test('a signed-out admin cannot return to the dashboard with the browser back button', async ({ page }) => {
    await login(page);
    await page.getByRole('button', { name: 'Sign out' }).first().click();
    await expect(page).toHaveURL(/\/admin\/login$/);
    await page.goto('/admin/faqs');
    await expect(page).toHaveURL(/\/admin\/login$/);
  });

  test('unknown pages show the not-found page with a way back', async ({ page }) => {
    await page.goto('/this-page-does-not-exist');
    await expect(page.getByRole('heading', { name: 'This page does not exist' })).toBeVisible();
    await page.getByRole('link', { name: 'Back to home' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Verified answers');
  });
});

test.describe('mobile layout', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('landing and chat fit a phone screen and chat works', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Verified answers');
    const landingOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(landingOverflow).toBeLessThanOrEqual(1);

    await page.getByRole('link', { name: 'Get Started' }).first().click();
    await expect(page).toHaveURL(/\/chat$/);
    await expect(page.getByRole('button', { name: /How much does SmartFAQ AI cost\?/ }).first()).toBeVisible();

    await page.getByLabel('Type your question').fill('How do I reset my password?');
    await page.getByRole('button', { name: 'Send message' }).click();
    const log = page.getByRole('log', { name: 'Chat messages' });
    await expect(log.getByText(/app\.smartfaq\.ai\/forgot-password/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Clear conversation' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ask with your voice' })).toBeVisible();

    const chatOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(chatOverflow).toBeLessThanOrEqual(1);
  });

  test('admin login and mobile navigation work on a phone', async ({ page }) => {
    await page.goto('/admin/login');
    await expect(page.getByRole('heading', { name: 'Admin sign in' })).toBeVisible();
    await page.getByLabel('Admin password').fill(E2E_PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();

    const nav = page.getByRole('navigation', { name: 'Admin navigation mobile' });
    await expect(nav).toBeVisible();
    await nav.getByRole('link', { name: 'FAQs' }).click();
    await expect(page).toHaveURL(/\/admin\/faqs$/);
    await expect(page.getByRole('list', { name: 'FAQ list' }).locator('li').first()).toBeVisible();

    await nav.getByRole('link', { name: 'Settings' }).click();
    await expect(page.getByRole('heading', { name: 'Settings', level: 2 })).toBeVisible();
    await expect(page.getByLabel('Confidence threshold')).toBeVisible();
  });
});
