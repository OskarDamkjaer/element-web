/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Room } from "matrix-js-sdk/src/matrix";
import { stubClient } from "test-utils";

import { getLoneSticker } from "./getLoneSticker";
import { getAvailableImagePacks } from "./getAvailableImagePacks";
import { type ImagePack } from "./ImagePack";
import EditorModel from "../editor/model";
import { createPartCreator } from "../editor/__mocks__";
import { type Part } from "../editor/parts";
import SettingsStore from "../settings/SettingsStore";

vi.mock("./getAvailableImagePacks", () => ({ getAvailableImagePacks: vi.fn() }));

describe("getLoneSticker", () => {
    const client = stubClient();
    const room = new Room("!room:server", client, client.getSafeUserId());
    const pc = createPartCreator();
    let imagePacksEnabled: boolean;

    const wave = { shortcode: "wave", url: "mxc://server/wave", body: "A wave", info: { w: 128, h: 128 } };
    const pack = (usage: string[]): ImagePack => ({
        roomId: room.roomId,
        stateKey: usage.join(),
        usage,
        images: [wave],
        isEnabledGlobally: false,
    });
    const emoticon = (shortcode = "wave", url = "mxc://server/wave"): Part => pc.emoticon(shortcode, url, shortcode);
    const model = (parts: Part[]): EditorModel => new EditorModel(parts, pc);

    beforeEach(() => {
        imagePacksEnabled = true;
        const realGetValue = SettingsStore.getValue;
        vi.spyOn(SettingsStore, "getValue").mockImplementation((name, roomId) =>
            name === "feature_image_packs" ? imagePacksEnabled : realGetValue(name, roomId),
        );
        vi.mocked(getAvailableImagePacks).mockReturnValue([pack([])]);
    });

    afterEach(() => {
        vi.mocked(SettingsStore.getValue).mockRestore();
    });

    it("is the image of a lone emoticon, with the description and metadata from its pack", () => {
        expect(getLoneSticker(model([emoticon()]), room)).toBe(wave);
        expect(getAvailableImagePacks).toHaveBeenCalledWith(room);
    });

    it("ignores whitespace around the emoticon", () => {
        expect(getLoneSticker(model([pc.plain(" "), emoticon(), pc.plain("  ")]), room)).toBe(wave);
    });

    it.each([
        ["text", () => [pc.plain("hello "), emoticon()]],
        ["another emoticon", () => [emoticon(), emoticon()]],
        ["a line break", () => [emoticon(), pc.newline()]],
        ["only text", () => [pc.plain(":wave:")]],
        ["an emoticon that isn't in a pack", () => [emoticon("wave", "mxc://server/other")]],
    ])("is nothing for a message with %s", (_, parts) => {
        expect(getLoneSticker(model(parts()), room)).toBeUndefined();
    });

    it("is nothing for an emoticon from a pack that is only for emoticons", () => {
        vi.mocked(getAvailableImagePacks).mockReturnValue([pack(["emoticon"])]);
        expect(getLoneSticker(model([emoticon()]), room)).toBeUndefined();
    });

    it("is the image when a pack for stickers has it too", () => {
        vi.mocked(getAvailableImagePacks).mockReturnValue([pack(["emoticon"]), pack(["sticker"])]);
        expect(getLoneSticker(model([emoticon()]), room)).toBe(wave);
    });

    it("is nothing for an image known to be no larger than a large emoticon", () => {
        const small = { ...wave, info: { w: 48, h: 48 } };
        vi.mocked(getAvailableImagePacks).mockReturnValue([{ ...pack([]), images: [small] }]);
        expect(getLoneSticker(model([emoticon()]), room)).toBeUndefined();
    });

    it("is the image when its size isn't known", () => {
        const unknown = { shortcode: "wave", url: "mxc://server/wave" };
        vi.mocked(getAvailableImagePacks).mockReturnValue([{ ...pack([]), images: [unknown] }]);
        expect(getLoneSticker(model([emoticon()]), room)).toBe(unknown);
    });

    it("is nothing with image packs disabled", () => {
        imagePacksEnabled = false;
        expect(getLoneSticker(model([emoticon()]), room)).toBeUndefined();
    });
});
