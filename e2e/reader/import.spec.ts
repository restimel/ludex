import { IMPORTED, demoBundle, expect, test } from '../test';

test.describe('import', () => {
    test('imports a .ludex file, keeps it after a reload and removes it', async ({ page }) => {
        await page.goto('/');
        await page.locator('input[type=file]').setInputFiles(demoBundle());
        await expect(page).toHaveURL(`/game/${IMPORTED.id}`);
        await expect(page.getByText('Imported package, kept in this browser only.')).toBeVisible();

        /* The images come from the file, not from a server. */
        await page.goto(`/game/${IMPORTED.id}/read/setup/setup-apples?lang=en&p=2`);
        await expect(page.locator('.scene-view__image')).toHaveAttribute('src', /^blob:/);

        await page.goto('/');
        const card = page.locator('.game-card').filter({ hasText: IMPORTED.title });
        await expect(card.getByText('Imported')).toBeVisible();
        await expect(page.locator('.game-card')).toHaveCount(2);

        await card.click();
        page.once('dialog', (dialog) => void dialog.accept());
        await page.getByRole('button', { name: 'Remove from this browser' }).click();
        await expect(page).toHaveURL('/');
        await expect(page.locator('.game-card')).toHaveCount(1);
        await page.reload();
        await expect(page.locator('.game-card')).toHaveCount(1);
    });

    test('refuses a file that is not a package', async ({ page }) => {
        await page.goto('/');
        await page.locator('input[type=file]').setInputFiles({
            name: 'notes.ludex',
            mimeType: 'text/plain',
            buffer: Buffer.from('not a package'),
        });
        await expect(page.getByText('This file is not a Ludex package.')).toBeVisible();
        await expect(page).toHaveURL('/');
    });
});
