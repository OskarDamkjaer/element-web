/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import { describe, expect, it } from "vitest";

import { getShortcodeForFile } from "./getShortcodeForFile";

describe("getShortcodeForFile", () => {
    it.each([
        ["wave.png", "wave"],
        ["Party cat (final).v2.gif", "Party_cat_final_v2"],
        ["no-extension", "no-extension"],
        ["日本語.png", "image"],
        [".png", "image"],
        [`${"a".repeat(150)}.png`, "a".repeat(100)],
    ])("turns %s into %s", (fileName, shortcode) => {
        expect(getShortcodeForFile(fileName, new Set())).toBe(shortcode);
    });

    it("numbers a shortcode that is taken", () => {
        expect(getShortcodeForFile("wave.png", new Set(["wave"]))).toBe("wave_2");
        expect(getShortcodeForFile("wave.png", new Set(["wave", "wave_2"]))).toBe("wave_3");
    });

    it("keeps a numbered shortcode within 100 characters", () => {
        const taken = new Set(["a".repeat(100)]);
        expect(getShortcodeForFile(`${"a".repeat(100)}.png`, taken)).toBe(`${"a".repeat(98)}_2`);
    });
});
