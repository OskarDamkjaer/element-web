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
    test.use({ serviceWorkers: "allow" });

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

    test("inserts a custom emoticon from the emoji picker", async ({ page, app }) => {
        await page.getByRole("region", { name: "Message composer" }).getByRole("button", { name: "Emoji" }).click();
        await page.getByRole("img", { name: ":wave:" }).click();
        await page.keyboard.press("Escape");

        const composer = app.getComposerField();
        await expect(composer.getByRole("img", { name: "A waving square" })).toBeVisible();
        await composer.press("Enter");

        // A message of only emoticons shows them large
        const emoticon = page.getByTestId("event-tile").last().getByRole("img", { name: "A waving square" });
        await expect(emoticon).toBeVisible();
        await expect(emoticon).toHaveCSS("height", "48px");
    });

    test("sends a lone emoticon as a sticker when its pack has stickers too", async ({ page, app }) => {
        // Make the emoticon pack usable for anything
        const roomId = await app.client.evaluate(
            (client) => client.getRooms().find((r) => r.name === "Image packs")!.roomId,
        );
        const emoticon = await app.client.uploadContent(EMOTICON, { name: "both.png", type: "image/png" });
        await app.client.sendStateEvent(
            roomId,
            "m.room.image_pack",
            { pack: { display_name: "Both" }, images: { both: { url: emoticon.content_uri, body: "For both" } } },
            "both",
        );

        const composer = app.getComposerField();
        await composer.pressSequentially(":bot");
        await page.getByRole("option", { name: ":both:" }).click();
        await composer.press("Enter");

        const lastTile = page.getByTestId("event-tile").last();
        await expect(lastTile.getByRole("img", { name: "For both" })).toBeVisible();
        await expect(lastTile.locator("img[data-mx-emoticon]")).toHaveCount(0);
        // The event shows up in the timeline once the server has echoed it
        await expect
            .poll(() =>
                app.client.evaluate(
                    (client, roomId) =>
                        client
                            .getRoom(roomId)!
                            .getLiveTimeline()
                            .getEvents()
                            .some((event) => event.getType() === "m.sticker"),
                    roomId,
                ),
            )
            .toBe(true);

        // With text around it, it stays an emoticon
        await composer.pressSequentially("hi :bot");
        await page.getByRole("option", { name: ":both:" }).click();
        await composer.press("Enter");
        await expect(page.getByTestId("event-tile").last().locator("img[data-mx-emoticon]")).toBeVisible();
    });

    test("creates a pack, adds an image to it and uses it in all rooms", async ({ page, app }) => {
        const dialog = await app.settings.openRoomSettings("Emoji and stickers");

        await dialog.getByRole("textbox", { name: "Name" }).fill("Squares");
        await dialog.getByRole("checkbox", { name: "Stickers" }).uncheck();
        await dialog.getByRole("button", { name: "Create pack" }).click();
        await expect(dialog.getByText("Emoji · 0 images")).toBeVisible();

        // An image larger than a sticker needs to be
        const large = await page.evaluate(async () => {
            const canvas = document.createElement("canvas");
            canvas.width = 1024;
            canvas.height = 256;
            const context = canvas.getContext("2d")!;
            context.fillStyle = "purple";
            context.fillRect(0, 0, canvas.width, canvas.height);
            const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), "image/png"));
            return Array.from(new Uint8Array(await blob.arrayBuffer()));
        });

        await dialog.getByLabel("Add images to Squares").setInputFiles([
            { name: "Green square.png", mimeType: "image/png", buffer: EMOTICON },
            { name: "flash.gif", mimeType: "image/gif", buffer: STICKER },
            { name: "banner.png", mimeType: "image/png", buffer: Buffer.from(large) },
        ]);
        const squares = dialog.getByRole("list", { name: "Squares" });
        await expect(squares.getByRole("textbox", { name: "Shortcode of :flash:" })).toBeVisible();
        const images = await app.client.evaluate((client) => {
            const room = client.getRooms().find((r) => r.name === "Image packs")!;
            return room.currentState.getStateEvents("m.room.image_pack", "squares")!.getContent().images;
        });
        // The animated image is uploaded as it is, with its size
        expect(images.flash.info).toEqual({ w: 32, h: 32, mimetype: "image/gif", size: STICKER.length });
        // The large image is scaled down
        expect(images.banner.info).toMatchObject({ w: 512, h: 128, mimetype: "image/png" });
        const shortcode = squares.getByRole("textbox", { name: "Shortcode of :Green_square:" });
        await expect(shortcode).toBeVisible();

        await shortcode.fill("green");
        await shortcode.press("Enter");
        await expect(squares.getByRole("textbox", { name: "Shortcode of :green:" })).toBeVisible();

        const pack = dialog.getByRole("listitem").filter({ has: page.getByRole("list", { name: "Squares" }) });
        await pack.getByRole("switch", { name: "Use in all my rooms" }).click();
        await expect(pack.getByRole("switch", { name: "Use in all my rooms" })).toBeChecked();
        await app.closeDialog();

        // The pack can now be used in another room
        const otherRoomId = await app.client.createRoom({ name: "Other room" });
        await app.viewRoomById(otherRoomId);
        const composer = app.getComposerField();
        await composer.pressSequentially(":gree");
        await page.getByRole("option", { name: ":green:" }).click();
        await expect(composer.getByRole("img", { name: "green" })).toBeVisible();
    });

    test("lists the room's packs in its settings", { tag: "@screenshot" }, async ({ page, app }) => {
        const dialog = await app.settings.openRoomSettings("Emoji and stickers");

        await expect(dialog.getByText("Emoji · 1 image")).toBeVisible();
        await expect(dialog.getByText("Stickers · 1 image")).toBeVisible();
        await expect(dialog.getByText("By the party")).toBeVisible();
        const stickers = page.getByRole("list", { name: "Party stickers" });
        await expect(stickers.getByRole("textbox", { name: "Shortcode of :party:" })).toBeVisible();
        // The sticker, also used as the pack's avatar, is animated, so it is masked
        await expect(dialog).toMatchScreenshot("settings-tab.png", {
            mask: [dialog.getByRole("listitem").filter({ has: stickers }).locator("img")],
        });
    });
});
