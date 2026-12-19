/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import { describe, expect, it } from "vitest";

import { getReactionShortcode } from "./reactionShortcode";

describe("getReactionShortcode", () => {
    it("reads the shortcode under either name", () => {
        expect(getReactionShortcode({ shortcode: "wave" })).toBe("wave");
        expect(getReactionShortcode({ "com.beeper.reaction.shortcode": ":wave:" })).toBe(":wave:");
    });

    it.each([[undefined], [""], [42], [{ a: 1 }], [["wave"]], ["a".repeat(101)]])("ignores %j", (shortcode) => {
        expect(getReactionShortcode({ "com.beeper.reaction.shortcode": shortcode })).toBeUndefined();
    });
});
