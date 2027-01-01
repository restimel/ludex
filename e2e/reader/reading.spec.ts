import { DEMO, expect, test } from '../test';

test.describe('settings and reading', () => {
    test('chooses the language, players and variant, then reads step by step', async ({ page }) => {
        await page.goto(`/game/${DEMO.id}`);
        await expect(page.getByRole('heading', { name: DEMO.title })).toBeVisible();
        const language = page.getByRole('combobox', { name: 'Language of the rules' });
        await language.selectOption('fr');
        await expect(page.getByRole('heading', { name: 'Verger (démo)' })).toBeVisible();
        await language.selectOption('en');
        await page.getByRole('button', { name: '3', exact: true }).click();
        await page.getByText('Storm', { exact: true }).click();
        await page.getByRole('button', { name: 'Read the rules' }).click();

        await expect(page).toHaveURL(/\/read\/setup\/setup-apples\?lang=en&p=3&m=storm/);
        await expect(page.getByRole('heading', { name: 'Setup', level: 1 })).toBeVisible();
        /* The note for 3 or 4 players shows. */
        await expect(page.getByText('Also open the market.')).toBeVisible();

        await page.keyboard.press('ArrowRight');
        await expect(page).toHaveURL(/\/read\/pick\/pick-apple/);
        await page.getByRole('button', { name: 'Next' }).click();
        await expect(page).toHaveURL(/\/read\/storm-phase\/storm-drop/);
        await expect(page.getByText('End of the rules.')).toBeVisible();

        /* A link of the text goes to another section. */
        await page.getByRole('link', { name: 'setup', exact: true }).click();
        await expect(page).toHaveURL(/\/read\/setup\/setup-apples/);
    });

    test('hides what does not apply to the settings', async ({ page }) => {
        await page.goto(`/game/${DEMO.id}/read/setup/setup-apples?lang=en&p=2`);
        await expect(page.getByRole('heading', { name: 'Setup', level: 1 })).toBeVisible();
        await expect(page.getByText('Also open the market.')).toBeHidden();
        await expect(page.locator('.toc-tree__link', { hasText: 'Storm' })).toHaveCount(0);
        await expect(page.locator('.toc-tree__flow')).toContainText('Until the orchard is empty');
    });

    test('highlights in the contents the sections that a module changes', async ({ page }) => {
        await page.goto(`/game/${DEMO.id}/read/setup/setup-apples?lang=en&p=3&m=storm`);
        const contents = page.getByRole('navigation', { name: 'Contents' });
        const marked = contents.locator('.toc-tree__link--marked');
        await expect(marked).toHaveCount(0);

        const toggle = contents.getByRole('button', { name: 'Storm' });
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-pressed', 'true');
        await expect(marked).toHaveText(['Storm']);
        await page.screenshot({ path: test.info().outputPath('highlight.png') });

        /* The highlight stays while the reader moves through the rules. */
        await page.keyboard.press('ArrowRight');
        await expect(page).toHaveURL(/\/read\/pick\/pick-apple/);
        await expect(marked).toHaveText(['Storm']);

        await toggle.click();
        await expect(marked).toHaveCount(0);
    });

    test('reads for a group of player counts with close rules', async ({ page }) => {
        await page.goto(`/game/${DEMO.id}`);
        await page.getByRole('button', { name: '3', exact: true }).click();
        await expect(page.getByText('With 2–4 players, the rules are close')).toBeVisible();
        await page.getByText('Read for 2–4 players at once').click();
        for (const count of ['2', '3', '4']) {
            await expect(page.getByRole('button', { name: count, exact: true })).toHaveAttribute(
                'aria-pressed',
                'true',
            );
        }
        await page.screenshot({ path: test.info().outputPath('players.png') });
        await page.getByRole('button', { name: 'Read the rules' }).click();

        await expect(page).toHaveURL(/p=2%2C3%2C4|p=2,3,4/);
        /* The note for 3 or 4 players shows, and says for which counts. */
        await expect(page.getByText('Also open the market.')).toBeVisible();
        await expect(page.getByText('With 3–4 players', { exact: true })).toBeVisible();
        await page.screenshot({ path: test.info().outputPath('players-reading.png') });
    });

    test('completes a URL without settings from the last choice', async ({ page }) => {
        await page.goto(`/game/${DEMO.id}`);
        await page.getByRole('button', { name: '4', exact: true }).click();
        await page.getByRole('button', { name: 'Read the rules' }).click();
        await expect(page).toHaveURL(/p=4/);
        await page.goto(`/game/${DEMO.id}/read/gameplay`);
        await expect(page).toHaveURL(/\/read\/pick\/pick-apple\?lang=en&p=4/);
    });
});
