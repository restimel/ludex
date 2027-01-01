import { DEMO, expect, pointIn, test } from '../test';

const SETUP = `/game/${DEMO.id}/read/setup/setup-apples?lang=en`;

test.describe('scene', () => {
    test('a zone link lights its zone and draws a line to it', async ({ page }) => {
        await page.goto(`${SETUP}&p=2`);
        await page.locator('.scene-view__image').waitFor();
        const supply = page.locator('[data-ref="zone:supply"]');
        await supply.hover();
        await expect(page.locator('.scene-view__label')).toHaveText('Supply');
        await expect(page.locator('.connector-layer__line')).toHaveCount(1);
        await expect(page.locator('[data-zone="supply"]')).toHaveClass(/scene-view__zone--active/);

        /* A click pins the zone; Escape clears it. */
        await supply.click();
        await page.mouse.move(5, 500);
        await expect(page.locator('.connector-layer__line')).toHaveCount(1);
        await page.keyboard.press('Escape');
        await expect(page.locator('.connector-layer__line')).toHaveCount(0);
    });

    test('the keyboard focus lights a zone too', async ({ page }) => {
        await page.goto(`${SETUP}&p=2`);
        await page.locator('[data-ref="zone:supply"]').focus();
        await expect(page.locator('.scene-view__label')).toHaveText('Supply');
    });

    test('pointing at the scene lights the references of the text', async ({ page }) => {
        await page.goto(`${SETUP}&p=2`);
        await page.locator('.scene-view__image').waitFor();
        const point = await pointIn(page, '.scene-view__frame', 0.5, 0.75);
        await page.mouse.move(point.x, point.y);
        await expect(page.locator('[data-ref="zone:supply"]')).toHaveClass(/ref--active/);
    });

    test('an unused zone is darkened and says why', async ({ page }) => {
        await page.goto(`${SETUP}&p=2`);
        await expect(page.locator('[data-zone="market"]')).toHaveClass(
            /scene-view__zone--inactive/,
        );
        const point = await pointIn(page, '.scene-view__frame', 0.75, 0.25);
        await page.mouse.move(point.x, point.y);
        const label = page.locator('.scene-view__label');
        await expect(label).toContainText('Market');
        await expect(label).toContainText('Not used with 2 players');
    });

    test('component and term cards live in the URL', async ({ page }) => {
        await page.goto(`${SETUP}&p=2`);
        await page.locator('[data-ref="comp:apple"]').click();
        await expect(page).toHaveURL(/d=comp:apple/);
        const card = page.locator('.detail-card');
        await expect(card).toContainText('Apple');
        await expect(card).toContainText('× 20');
        await page.goBack();
        await expect(card).toHaveCount(0);

        await page.goto(`/game/${DEMO.id}/read/pick/pick-apple?lang=en&p=2`);
        await page.locator('[data-ref="term:picker"]').click();
        await expect(card).toContainText('The person whose turn it is.');
        /* The focus list shows the component as a thumbnail. */
        await expect(page.locator('.component-strip__item')).toHaveText('Apple');
    });

    test('the glossary page lists the components and terms', async ({ page }) => {
        await page.goto(`/game/${DEMO.id}/glossary?lang=en&p=3`);
        await expect(page.locator('#comp-apple')).toContainText('× 30');
        await expect(page.locator('#term-picker')).toContainText('Picker');
    });
});
