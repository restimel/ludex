import { DEMO, expect, test } from '../test';

test.describe('offline', () => {
    test('a game opened once can be read without network', async ({ page, context }) => {
        await page.goto(`/game/${DEMO.id}`);
        await expect(page.getByText('Available offline.')).toBeVisible({ timeout: 30_000 });

        await context.setOffline(true);
        await page.goto('/');
        await expect(page.locator('.game-card')).toHaveCount(1);
        await page.goto(`/game/${DEMO.id}/read/pick/pick-apple?lang=en&p=2`);
        const image = page.locator('.scene-view__image');
        await expect(image).toBeVisible();
        await expect
            .poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
            .toBeGreaterThan(0);
        await context.setOffline(false);
    });
});
