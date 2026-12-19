/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

// @vitest-environment happy-dom

import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "test-utils-rtl";
import userEvent from "@testing-library/user-event";
import { type MatrixClient, Room } from "matrix-js-sdk/src/matrix";
import { stubClient } from "test-utils";

import Stickerpicker from "./Stickerpicker";
import SettingsStore from "../../../settings/SettingsStore";
import { getAvailableImagePacks } from "../../../imagepacks/getAvailableImagePacks";
import { type ImagePack } from "../../../imagepacks/ImagePack";
import { EmojiPickerWithRecents } from "../../../emojipicker/EmojiPickerWithRecents";
import { SDKContext } from "../../../contexts/SDKContext";
import { SDKContextClass } from "../../../contexts/SDKContextClass";
import WidgetUtils, { type UserWidget } from "../../../utils/WidgetUtils";
import dis from "../../../dispatcher/dispatcher";

vi.mock("../../../imagepacks/getAvailableImagePacks", () => ({ getAvailableImagePacks: vi.fn() }));
// The picker itself is tested in shared-components; here we check what the sticker picker gives it.
vi.mock("../../../emojipicker/EmojiPickerWithRecents", () => ({ EmojiPickerWithRecents: vi.fn(() => null) }));
// The widget's tile needs much more set up, and isn't what these tests are about.
vi.mock("../elements/AppTile", () => ({ default: () => <div>Sticker widget</div> }));
vi.mock("../elements/PersistedElement", () => ({
    default: Object.assign(({ children }: { children: React.ReactNode }) => <>{children}</>, {
        destroyElement: vi.fn(),
    }),
    getPersistKey: (id: string) => id,
}));

describe("Stickerpicker", () => {
    let client: MatrixClient;
    let room: Room;
    let imagePacksEnabled: boolean;
    let setStickerPickerOpen: ReturnType<typeof vi.fn<(isStickerPickerOpen: boolean) => void>>;

    const pack = (displayName: string, usage: string[], body?: string): ImagePack => ({
        roomId: room.roomId,
        stateKey: displayName,
        displayName,
        attribution: `By ${displayName}`,
        usage,
        images: [
            {
                shortcode: `${displayName}_1`,
                url: `mxc://server/${displayName}`,
                body,
                info: { w: 256, h: 256, mimetype: "image/gif" },
            },
        ],
        isEnabledGlobally: false,
    });

    function renderPicker(): void {
        render(
            <SDKContext.Provider value={SDKContextClass.instance}>
                <Stickerpicker
                    room={room}
                    threadId={null}
                    isStickerPickerOpen
                    setStickerPickerOpen={setStickerPickerOpen}
                />
            </SDKContext.Provider>,
        );
    }

    const pickerProps = (): React.ComponentProps<typeof EmojiPickerWithRecents> =>
        vi.mocked(EmojiPickerWithRecents).mock.lastCall![0];

    beforeEach(() => {
        client = stubClient();
        room = new Room("!room:server", client, client.getSafeUserId());
        setStickerPickerOpen = vi.fn<(isStickerPickerOpen: boolean) => void>();
        imagePacksEnabled = true;
        const realGetValue = SettingsStore.getValue;
        vi.spyOn(SettingsStore, "getValue").mockImplementation((name, roomId) =>
            name === "feature_image_packs" ? imagePacksEnabled : realGetValue(name, roomId),
        );
        vi.spyOn(WidgetUtils, "getStickerpickerWidgets").mockReturnValue([]);
        vi.mocked(EmojiPickerWithRecents).mockClear();
        vi.mocked(getAvailableImagePacks).mockReturnValue([
            pack("cats", ["sticker"], "A cat"),
            pack("dogs", []),
            pack("emoticons", ["emoticon"]),
        ]);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("offers the stickers of the room's sticker packs", () => {
        renderPicker();

        const props = pickerProps();
        expect(props.stickers).toBe(true);
        expect(props.customCategories!.map((category) => [category.name, category.subtitle])).toEqual([
            ["cats", "By cats"],
            ["dogs", "By dogs"],
        ]);
        expect(props.customCategories![0].emojis).toEqual([
            {
                key: "mxc://server/cats",
                shortcode: "cats_1",
                label: "A cat",
                src: expect.stringContaining("/thumbnail/server/cats"),
            },
        ]);
    });

    it("sends a sticker with the description and metadata of its image, and closes", () => {
        const dispatch = vi.spyOn(dis, "dispatch");
        renderPicker();

        let recordAsRecent: boolean | undefined;
        act(() => {
            recordAsRecent = pickerProps().onChoose("mxc://server/cats");
        });
        expect(recordAsRecent).toBe(false);
        expect(dispatch).toHaveBeenCalledWith({
            action: "post_sticker_message",
            data: {
                content: { url: "mxc://server/cats", info: { w: 256, h: 256, mimetype: "image/gif" } },
                description: "A cat",
                threadId: null,
            },
        });
        expect(setStickerPickerOpen).toHaveBeenCalledWith(false);
    });

    it("describes a sticker without a description by its shortcode", () => {
        const dispatch = vi.spyOn(dis, "dispatch");
        renderPicker();

        act(() => {
            pickerProps().onChoose("mxc://server/dogs");
        });
        expect(dispatch).toHaveBeenCalledWith(
            expect.objectContaining({ data: expect.objectContaining({ description: "dogs_1" }) }),
        );
    });

    it("shows the usual content with image packs disabled", () => {
        imagePacksEnabled = false;
        renderPicker();

        expect(EmojiPickerWithRecents).not.toHaveBeenCalled();
        expect(screen.getByText("You don't currently have any stickerpacks enabled")).toBeInTheDocument();
    });

    it("can show the sticker picker widget instead", async () => {
        vi.spyOn(WidgetUtils, "getStickerpickerWidgets").mockReturnValue([
            {
                id: "stickers",
                type: "m.widget",
                sender: client.getSafeUserId(),
                state_key: "stickers",
                content: { type: "m.stickerpicker", url: "https://stickers.example.org", name: "Stickers" },
            } as unknown as UserWidget,
        ]);
        renderPicker();
        expect(screen.queryByText("Sticker widget")).not.toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: "Show stickers from your integration manager" }));
        expect(screen.getByText("Sticker widget")).toBeInTheDocument();
    });
});
