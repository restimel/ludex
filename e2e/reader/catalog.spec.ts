import { DEMO, expect, test } from '../test';

test.describe('catalog', () => {
    test('lists the games of the sources', async ({ page }) => {
        await page.goto('/');
        const card = page.locator('.game-card').filter({ hasText: DEMO.title });
        await expect(card).toBeVisible();
        await expect(card).toContainText('2 to 4 players');
        await expect(card).toContainText('15 to 20 min');
        await expect(card.locator('.ui-badge')).toHaveText(['French', 'English']);
    });

    test('filters by text and player count, in the URL', async ({ page }) => {
        await page.goto('/');
        const cards = page.locator('.game-card');
        await expect(cards).toHaveCount(1);

        await page.getByRole('textbox', { name: 'Search games' }).fill('verger');
        await expect(page).toHaveURL(/q=verger/);
        await expect(cards).toHaveCount(1);
        await page.getByRole('textbox', { name: 'Search games' }).fill('nothing like this');
        await expect(page.getByText('No game matches these filters.')).toBeVisible();

        await page.getByRole('button', { name: 'Clear the search' }).click();
        await expect(cards).toHaveCount(1);

        await page.goto('/?players=1');
        await expect(page.getByText('No game matches these filters.')).toBeVisible();
        await page.getByRole('button', { name: 'Clear the filters' }).click();
        await expect(cards).toHaveCount(1);
    });

    test('switches the interface language', async ({ page }) => {
        await page.goto('/');
        await page.getByRole('combobox', { name: 'Interface language' }).selectOption('fr');
        await expect(page.getByRole('heading', { name: 'Jeux' })).toBeVisible();
        await expect(page.getByRole('link', { name: 'Tous les jeux' })).toBeVisible();
    });
});
