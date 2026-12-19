/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

// @vitest-environment happy-dom

import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "test-utils-rtl";
import { EventType, type MatrixClient, Room } from "matrix-js-sdk/src/matrix";
import { mkMessage, stubClient } from "test-utils";

import ReactionPicker from "./ReactionPicker";
import { EmojiPickerWithRecents } from "../../../emojipicker/EmojiPickerWithRecents";
import SettingsStore from "../../../settings/SettingsStore";
import { getAvailableImagePacks } from "../../../imagepacks/getAvailableImagePacks";
import { type ImagePack } from "../../../imagepacks/ImagePack";

vi.mock("../../../imagepacks/getAvailableImagePacks", () => ({ getAvailableImagePacks: vi.fn() }));
// The picker itself is tested in shared-components; here we check what the reaction picker gives it.
vi.mock("../../../emojipicker/EmojiPickerWithRecents", () => ({ EmojiPickerWithRecents: vi.fn(() => null) }));

describe("ReactionPicker", () => {
    let client: MatrixClient;
    let room: Room;
    let imagePacksEnabled: boolean;

    const pack = (displayName: string, shortcodes: string[], usage: string[] = []): ImagePack => ({
        roomId: room.roomId,
        stateKey: displayName,
        displayName,
        usage,
        images: shortcodes.map((shortcode) => ({ shortcode, url: `mxc://server/${shortcode}` })),
        isEnabledGlobally: false,
    });

    /** Render the reaction picker and get the props it gives the emoji picker. */
    function renderPicker(): React.ComponentProps<typeof EmojiPickerWithRecents> {
        const mxEvent = mkMessage({ room: room.roomId, user: "@alice:server", msg: "Hello", event: true });
        render(<ReactionPicker mxEvent={mxEvent} onFinished={vi.fn()} />);
        return vi.mocked(EmojiPickerWithRecents).mock.lastCall![0];
    }

    beforeEach(() => {
        client = stubClient();
        room = new Room("!room:server", client, client.getSafeUserId());
        vi.mocked(client.getRoom).mockReturnValue(room);
        imagePacksEnabled = true;
        const realGetValue = SettingsStore.getValue;
        vi.spyOn(SettingsStore, "getValue").mockImplementation((name, roomId) =>
            name === "feature_image_packs" ? imagePacksEnabled : realGetValue(name, roomId),
        );
        vi.mocked(getAvailableImagePacks).mockReturnValue([
            pack("Cats", ["catJAM"], ["emoticon"]),
            pack("Stickers", ["sticker"], ["sticker"]),
        ]);
    });

    afterEach(() => {
        vi.mocked(SettingsStore.getValue).mockRestore();
    });

    it("offers the room's emoticon packs and reacts with an emoticon's URL", () => {
        const props = renderPicker();

        expect(getAvailableImagePacks).toHaveBeenCalledWith(room);

        expect(props.customCategories).toEqual([
            {
                id: "!room:server Cats",
                name: "Cats",
                emojis: [
                    {
                        key: "mxc://server/catJAM",
                        shortcode: "catJAM",
                        src: expect.stringContaining("/thumbnail/server/catJAM"),
                        label: undefined,
                    },
                ],
            },
        ]);

        props.onChoose("mxc://server/catJAM");
        expect(client.sendEvent).toHaveBeenCalledWith(room.roomId, EventType.Reaction, {
            "m.relates_to": { rel_type: "m.annotation", event_id: expect.any(String), key: "mxc://server/catJAM" },
            "com.beeper.reaction.shortcode": "catJAM",
        });
    });

    it("offers no packs with image packs disabled", () => {
        imagePacksEnabled = false;
        expect(renderPicker().customCategories).toBeUndefined();
        expect(getAvailableImagePacks).not.toHaveBeenCalled();
    });

    it("offers no packs for an unknown room", () => {
        vi.mocked(client.getRoom).mockReturnValue(null);
        expect(renderPicker().customCategories).toBeUndefined();
    });
});
