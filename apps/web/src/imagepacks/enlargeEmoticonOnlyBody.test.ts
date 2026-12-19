/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

// @vitest-environment happy-dom

import { describe, expect, it } from "vitest";

import { enlargeEmoticonOnlyBody } from "./enlargeEmoticonOnlyBody";

describe("enlargeEmoticonOnlyBody", () => {
    const emoticon = (name = "wave"): string =>
        `<img data-mx-emoticon="" src="https://server/thumbnail/${name}?width=800&amp;height=32&amp;method=scale" alt="${name}">`;
    const isEmojiOnly = (text: string): boolean => /^[🎉👋]+$/u.test(text);

    it("asks for larger thumbnails in a message of only emoticons", () => {
        const html = enlargeEmoticonOnlyBody(`${emoticon("wave")} ${emoticon("cat")}`, isEmojiOnly);
        expect(html).toContain("https://server/thumbnail/wave?width=800&amp;height=96&amp;method=scale");
        expect(html).toContain("https://server/thumbnail/cat?width=800&amp;height=96&amp;method=scale");
    });

    it("allows emoji, paragraphs and line breaks around the emoticons", () => {
        expect(enlargeEmoticonOnlyBody(`<p>${emoticon()} 🎉<br>👋</p>`, isEmojiOnly)).not.toBeNull();
    });

    it.each([
        ["text", `hello ${emoticon()}`],
        ["other elements", `<b>${emoticon()}</b>`],
        ["images that aren't emoticons", `${emoticon()}<img src="https://server/thumbnail/photo">`],
        ["no emoticons", "🎉"],
        ["more than 30 emoticons", emoticon().repeat(31)],
    ])("leaves a message with %s alone", (_, html) => {
        expect(enlargeEmoticonOnlyBody(html, isEmojiOnly)).toBeNull();
    });
});
