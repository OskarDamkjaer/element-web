/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import { describe, expect, it } from "vitest";

import { isAnimatedImage } from "./isAnimatedImage";

describe("isAnimatedImage", () => {
    const file = (type: string, content: string): File => new File([content], "image", { type });

    it.each([
        ["a GIF", "image/gif", "GIF89a", true],
        ["an animated PNG", "image/png", "\x89PNG....IHDR....acTL....IDAT", true],
        ["a still PNG", "image/png", "\x89PNG....IHDR....IDAT", false],
        ["an animated WebP", "image/webp", "RIFF....WEBPVP8X....ANIM....ANMF", true],
        ["a still WebP", "image/webp", "RIFF....WEBPVP8 ....", false],
        ["a JPEG, even with a marker of another format in it", "image/jpeg", "....ANIM....acTL", false],
    ])("tells whether %s is animated", async (_, type, content, animated) => {
        expect(await isAnimatedImage(file(type, content))).toBe(animated);
    });

    it("only looks at the start of the file", async () => {
        expect(await isAnimatedImage(file("image/png", `${"x".repeat(5000)}acTL`))).toBe(false);
    });
});
