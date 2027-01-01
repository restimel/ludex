import { DEMO, expect, test } from '../test';

test.describe('rule search', () => {
    test('finds steps, components and terms, and opens them', async ({ page }) => {
        await page.goto(`/game/${DEMO.id}/read/setup/setup-apples?lang=fr&p=2`);
        await page.locator('.scene-view__image').waitFor();
        await page.keyboard.press('/');
        await page.keyboard.type('cueilleur');
        const titles = page.locator('.rule-search__title');
        await expect(titles.first()).toHaveText('Cueilleur');
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/d=term:picker/);
        await expect(page.locator('.detail-card')).toContainText('La personne dont c');

        const field = page.getByRole('combobox', { name: 'Search the rules' });
        await field.fill('verger pomme');
        await field.press('ArrowDown');
        await expect(titles).toContainText(['Cueillir']);
        await page.getByRole('button', { name: 'Clear the search' }).click();
        await expect(field).toHaveValue('');
    });

    test('only finds what the settings show', async ({ page }) => {
        await page.goto(`/game/${DEMO.id}/read/setup/setup-apples?lang=en&p=2`);
        const field = page.getByRole('combobox', { name: 'Search the rules' });
        await field.fill('storm');
        await expect(page.getByText('No result.')).toBeVisible();
    });
});
