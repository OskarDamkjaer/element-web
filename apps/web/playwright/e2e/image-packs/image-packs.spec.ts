/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import { test, expect } from "../../element-web-test";

// A 32x32 green square, used as a custom emoticon
const EMOTICON = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAKUlEQVR4nO3NMQEAAAjDMEA50jHBvlRA07UVbbJ7AAAAAAAAAAAA8NcBn4kAwO7os6MAAAAASUVORK5CYII=",
    "base64",
);
// A 32x32 square flashing red and blue, used as an animated sticker
const STICKER = Buffer.from(
    "R0lGODlhIAAgAIEAAP8AAAAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQAFAAAACwAAAAAIAAgAAAINQABCBxIsKDBgwgTKlzIsKHDhxAjSpxIsaLFixgzatzIsaPHjyBDihxJsqTJkyhTqlzJUmRAACH5BAEUAAEALAAAAAAgACAAgQAA/wAAAAAAAAAAAAg1AAEIHEiwoMGDCBMqXMiwocOHECNKnEixosWLGDNq3Mixo8ePIEOKHEmypMmTKFOqXMlSZEAAOw==",
    "base64",
);

test.describe("Image packs", () => {
    // These tests load authenticated media, which needs the service worker. WebKit runs without one unless a
    // test asks for it (see playwright.config.ts).
    test.use({ serviceWorkers: "allow", labsFlags: ["feature_image_packs"] });

    test.beforeEach(async ({ app, user }) => {
        const roomId = await app.client.createRoom({ name: "Image packs" });
        const emoticon = await app.client.uploadContent(EMOTICON, { name: "wave.png", type: "image/png" });
        const sticker = await app.client.uploadContent(STICKER, { name: "party.gif", type: "image/gif" });
        await app.client.sendStateEvent(
            roomId,
            "m.room.image_pack",
            {
                pack: { display_name: "Emoticons", usage: ["emoticon"] },
                images: { wave: { url: emoticon.content_uri, body: "A waving square" } },
            },
            "emoticons",
        );
        await app.client.sendStateEvent(
            roomId,
            "m.room.image_pack",
            {
                pack: { display_name: "Party stickers", usage: ["sticker"], attribution: "By the party" },
                images: {
                    party: {
                        url: sticker.content_uri,
                        body: "Party time",
                        info: { w: 128, h: 128, mimetype: "image/gif", size: STICKER.length },
                    },
                },
            },
            "stickers",
        );
        await app.viewRoomById(roomId);
    });

    test("sends, edits and reacts with a custom emoticon", async ({ page, app }) => {
        const composer = app.getComposerField();
        await composer.pressSequentially("Hello :wav");
        await page.getByRole("option", { name: ":wave:" }).click();
        await expect(composer.getByRole("img", { name: "A waving square" })).toBeVisible();
        await composer.press("Enter");

        const tile = page.getByTestId("event-tile").filter({ hasText: "Hello" }).last();
        await expect(tile.getByRole("img", { name: "A waving square" })).toBeVisible();

        // Editing the message keeps the emoticon as an image
        await tile.hover();
        await tile.getByRole("toolbar", { name: "Message Actions" }).getByRole("button", { name: "Edit" }).click();
        const editComposer = tile.getByRole("textbox");
        await expect(editComposer.getByRole("img", { name: "A waving square" })).toBeVisible();
        await editComposer.press("End");
        await editComposer.pressSequentially(" again");
        await editComposer.press("Enter");
        await expect(tile).toContainText("again");
        await expect(tile.getByRole("img", { name: "A waving square" })).toBeVisible();

        // React with the emoticon from the reaction picker
        await tile.hover();
        await tile.getByRole("toolbar", { name: "Message Actions" }).getByRole("button", { name: "React" }).click();
        await expect(page.getByRole("heading", { name: "Emoticons" })).toBeVisible();
        await page.getByRole("img", { name: ":wave:" }).click();
        await expect(tile.getByRole("button", { name: /reacted with/ }).getByRole("img")).toBeVisible();
    });

    test("sends an animated sticker from a sticker pack", { tag: "@screenshot" }, async ({ page, app }) => {
        const options = await app.openMessageComposerOptions();
        await options.getByRole("menuitem", { name: "Sticker" }).click();

        const picker = page.getByRole("region", { name: "Sticker picker" });
        await expect(picker.getByRole("heading", { name: "Party stickers" })).toBeVisible();
        await expect(picker.getByText("By the party")).toBeVisible();
        // The sticker is animated, so it is masked
        await expect(picker).toMatchScreenshot("sticker-picker.png", {
            mask: [picker.getByRole("img", { name: "Party time" })],
        });
        await picker.getByRole("img", { name: "Party time" }).click();
        await expect(picker).not.toBeVisible();

        const sticker = page.getByTestId("event-tile").last().getByRole("img", { name: "Party time" });
        await expect(sticker).toBeVisible();
    });

    test("lists the room's packs in its settings", { tag: "@screenshot" }, async ({ page, app }) => {
        const dialog = await app.settings.openRoomSettings("Emoji and stickers");

        await expect(dialog.getByText("Emoji · 1 image")).toBeVisible();
        await expect(dialog.getByText("Stickers · 1 image")).toBeVisible();
        await expect(dialog.getByText("By the party")).toBeVisible();
        const stickers = page.getByRole("list", { name: "Party stickers" });
        await expect(stickers.getByText(":party:")).toBeVisible();
        // The sticker, also used as the pack's avatar, is animated, so it is masked
        await expect(dialog).toMatchScreenshot("settings-tab.png", {
            mask: [dialog.getByRole("listitem").filter({ has: stickers }).locator("img")],
        });
    });
});
