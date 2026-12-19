/*
Copyright 2024 New Vector Ltd.
Copyright 2022 Ryan Browne <code@commonlawfeature.com>

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE files in the repository root for full details.
*/

// @vitest-environment happy-dom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { stubClient, mkStubRoom } from "test-utils";

import EmojiProvider from "./EmojiProvider";
import { add } from "../emojipicker/recent";
import { MatrixClientPeg } from "../MatrixClientPeg";
import SettingsStore from "../settings/SettingsStore";
import { getAvailableImagePacks } from "../imagepacks/getAvailableImagePacks";
import { type ImagePack } from "../imagepacks/ImagePack";

vi.mock("../imagepacks/getAvailableImagePacks", () => ({ getAvailableImagePacks: vi.fn().mockReturnValue([]) }));

const EMOJI_SHORTCODES = [
    ":+1",
    ":heart",
    ":grinning",
    ":hand",
    ":man",
    ":sweat",
    ":monkey",
    ":boat",
    ":mailbox",
    ":cop",
    ":bow",
    ":kiss",
    ":golf",
];

// Some emoji shortcodes are too short and do not actually trigger autocompletion until the ending `:`.
// This means that we cannot compare their autocompletion before and after the ending `:` and have
// to simply assert that the final completion with the colon is the exact emoji.
const TOO_SHORT_EMOJI_SHORTCODE = [{ emojiShortcode: ":o", expectedEmoji: "⭕️" }];

interface CompletionComponentProps {
    title: string;
    description?: string;
}

describe("EmojiProvider", function () {
    const testRoom = mkStubRoom(undefined, undefined, undefined);
    stubClient();
    MatrixClientPeg.safeGet();

    it.each(EMOJI_SHORTCODES)("Returns consistent results after final colon %s", async function (emojiShortcode) {
        const ep = new EmojiProvider(testRoom);
        const range = { beginning: true, start: 0, end: 3 };
        const completionsBeforeColon = await ep.getCompletions(emojiShortcode, range);
        const completionsAfterColon = await ep.getCompletions(emojiShortcode + ":", range);

        const firstCompletionWithoutColon = completionsBeforeColon[0].completion;
        const firstCompletionWithColon = completionsAfterColon[0].completion;

        expect(firstCompletionWithoutColon).toEqual(firstCompletionWithColon);
    });

    it.each(TOO_SHORT_EMOJI_SHORTCODE)(
        "Returns correct results after final colon $emojiShortcode",
        async ({ emojiShortcode, expectedEmoji }) => {
            const ep = new EmojiProvider(testRoom);
            const range = { beginning: true, start: 0, end: 3 };
            const completions = await ep.getCompletions(emojiShortcode + ":", range);

            expect(completions[0].completion).toEqual(expectedEmoji);
        },
    );

    it("Recently used emojis are correctly sorted", async function () {
        add("😘"); //kissing_heart
        add("💗"); //heartpulse
        add("💗"); //heartpulse
        add("😍"); //heart_eyes

        const ep = new EmojiProvider(testRoom);
        const completionsList = await ep.getCompletions(":heart", { beginning: true, start: 0, end: 6 });
        expect((completionsList[0]?.component?.props as CompletionComponentProps).title).toEqual(":heartpulse:");
        expect((completionsList[1]?.component?.props as CompletionComponentProps).title).toEqual(":heart_eyes:");
    });

    it("Exact match in recently used takes the lead", async function () {
        add("😘"); //kissing_heart
        add("💗"); //heartpulse
        add("💗"); //heartpulse
        add("😍"); //heart_eyes

        add("❤️"); //heart
        const ep = new EmojiProvider(testRoom);
        const completionsList = await ep.getCompletions(":heart", { beginning: true, start: 0, end: 6 });

        expect((completionsList[0]?.component?.props as CompletionComponentProps).title).toEqual(":heart:");
        expect((completionsList[1]?.component?.props as CompletionComponentProps).title).toEqual(":heartpulse:");
        expect((completionsList[2]?.component?.props as CompletionComponentProps).title).toEqual(":heart_eyes:");
    });

    describe("custom emoticons", () => {
        const range = { beginning: true, start: 0, end: 4 };
        let imagePacksEnabled: boolean;

        function pack(stateKey: string, shortcodes: string[], usage: string[] = []): ImagePack {
            return {
                roomId: "!room:server",
                stateKey,
                displayName: `Pack ${stateKey}`,
                usage,
                images: shortcodes.map((shortcode) => ({ shortcode, url: `mxc://server/${shortcode}` })),
                isEnabledGlobally: false,
            };
        }

        beforeEach(() => {
            imagePacksEnabled = true;
            const realGetValue = SettingsStore.getValue;
            vi.spyOn(SettingsStore, "getValue").mockImplementation((name, roomId) =>
                name === "feature_image_packs" ? imagePacksEnabled : realGetValue(name, roomId),
            );
            vi.mocked(getAvailableImagePacks)
                .mockClear()
                .mockReturnValue([
                    pack("a", ["catJAM", "cat_wave"]),
                    pack("b", ["sticker_cat"], ["sticker"]),
                    pack("c", ["happycat", "dog"], ["emoticon"]),
                ]);
        });

        afterEach(() => {
            vi.mocked(SettingsStore.getValue).mockRestore();
        });

        it("puts shortcodes starting with the query before those containing it", async () => {
            vi.mocked(getAvailableImagePacks).mockReturnValue([pack("a", ["happycat", "bobcat"]), pack("b", ["cat"])]);
            const ep = new EmojiProvider(testRoom);
            const completions = await ep.getCompletions(":cat", range);
            expect(completions.filter((c) => c.type === "emoticon").map((c) => c.completion)).toEqual([
                ":cat:",
                ":bobcat:",
                ":happycat:",
            ]);
        });

        it("come first, in pack order, matching anywhere in the shortcode", async () => {
            const ep = new EmojiProvider(testRoom);
            const completions = await ep.getCompletions(":CAT", range);

            expect(completions.slice(0, 3).map((c) => [c.type, c.completion, c.emoticon?.url])).toEqual([
                ["emoticon", ":catJAM:", "mxc://server/catJAM"],
                ["emoticon", ":cat_wave:", "mxc://server/cat_wave"],
                ["emoticon", ":happycat:", "mxc://server/happycat"],
            ]);
            // Each names its pack
            expect(
                completions.slice(0, 3).map((c) => (c.component?.props as CompletionComponentProps).description),
            ).toEqual(["Pack a", "Pack a", "Pack c"]);
            // Followed by regular emoji
            expect(completions[3].type).toBeUndefined();
            expect(completions[3].completion).toBe("🐱");
        });

        it("sees changes to the packs between queries", async () => {
            const ep = new EmojiProvider(testRoom);
            await ep.getCompletions(":cat", range);
            vi.mocked(getAvailableImagePacks).mockReturnValue([pack("new", ["cat_new"])]);
            const completions = await ep.getCompletions(":cat", range);
            expect(completions.filter((c) => c.type === "emoticon").map((c) => c.completion)).toEqual([":cat_new:"]);
        });

        it("suggests at most 20", async () => {
            vi.mocked(getAvailableImagePacks).mockReturnValue([
                pack(
                    "many",
                    Array.from({ length: 30 }, (_, i) => `cat${i}`),
                ),
            ]);
            const ep = new EmojiProvider(testRoom);
            const completions = await ep.getCompletions(":cat", range);
            expect(completions.filter((c) => c.type === "emoticon")).toHaveLength(20);
        });

        it("aren't suggested with image packs disabled", async () => {
            imagePacksEnabled = false;
            const ep = new EmojiProvider(testRoom);
            const completions = await ep.getCompletions(":cat", range);
            expect(completions.some((c) => c.type === "emoticon")).toBe(false);
            expect(getAvailableImagePacks).not.toHaveBeenCalled();
        });
    });
});
