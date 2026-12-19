/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import { describe, expect, it } from "vitest";

import { type ImagePack, isPackUsableAs } from "./ImagePack";

describe("isPackUsableAs", () => {
    const pack = (usage: string[]): ImagePack => ({
        roomId: "!room:server",
        stateKey: "",
        usage,
        images: [],
        isEnabledGlobally: false,
    });

    it("allows any usage for a pack without one", () => {
        expect(isPackUsableAs(pack([]), "emoticon")).toBe(true);
        expect(isPackUsableAs(pack([]), "sticker")).toBe(true);
    });

    it("allows only the listed usages otherwise", () => {
        expect(isPackUsableAs(pack(["sticker"]), "emoticon")).toBe(false);
        expect(isPackUsableAs(pack(["sticker"]), "sticker")).toBe(true);
        expect(isPackUsableAs(pack(["emoticon", "sticker"]), "emoticon")).toBe(true);
    });
});
