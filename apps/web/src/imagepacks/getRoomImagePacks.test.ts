/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

// @vitest-environment happy-dom

import { describe, expect, it, vi } from "vitest";
import { Room } from "matrix-js-sdk/src/matrix";
import { stubClient } from "test-utils";

import { getRoomImagePacks } from "./getRoomImagePacks";
import { getAvailableImagePacks } from "./getAvailableImagePacks";
import { type ImagePack } from "./ImagePack";

vi.mock("./getAvailableImagePacks", () => ({ getAvailableImagePacks: vi.fn() }));

describe("getRoomImagePacks", () => {
    const client = stubClient();
    const room = new Room("!room:server", client, client.getSafeUserId());

    const pack = (roomId: string, stateKey: string): ImagePack => ({
        roomId,
        stateKey,
        usage: [],
        images: [{ shortcode: "a", url: "mxc://server/a" }],
        isEnabledGlobally: false,
    });

    it("returns only the room's own packs, sorted by state key", () => {
        vi.mocked(getAvailableImagePacks).mockReturnValue([
            pack(room.roomId, "enabled"),
            pack("!other:server", ""),
            pack(room.roomId, "b"),
            pack("!space:server", ""),
        ]);

        expect(getRoomImagePacks(room).map((p) => p.stateKey)).toEqual(["b", "enabled"]);
        expect(getAvailableImagePacks).toHaveBeenCalledWith(room, false);
    });
});
