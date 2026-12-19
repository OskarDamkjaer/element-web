/*
 * Copyright 2026 Element Creations Ltd.
 *
 * SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
 * Please see LICENSE files in the repository root for full details.
 */

import preview from "../../../.storybook/preview";
import { fn } from "storybook/test";

import { EmojiPicker } from "./EmojiPicker";

const meta = preview.meta({
    title: "Core/EmojiPicker",
    component: EmojiPicker,
    tags: ["autodocs"],
    globals: {
        // Render emoji using Twemoji, as Element Web does, rather than the platform's emoji font
        rootCss: "app-web",
    },
    args: {
        onChoose: fn(() => true),
        onFinished: fn(),
        onRecordRecent: fn(),
    },
});

export const Default = meta.story();

export const WithRecents = meta.story({
    args: {
        recentEmojis: ["👍", "🎉", "❤️", "🚀"],
    },
});

export const WithSelected = meta.story({
    args: {
        selectedEmojis: new Set(["😀", "🙂"]),
    },
});

export const DisabledEmoji = meta.story({
    // Disable screenshot because it doesn't actually look any different
    tags: ["!snapshot"],
    args: {
        isEmojiDisabled: (unicode: string) => unicode === "😀",
    },
});

export const HideQuickReactions = meta.story({
    args: {
        showQuickReactions: false,
    },
});

/** A simple coloured image to stand in for a custom emoticon. */
const emoticonImage = (colour: string): string =>
    `data:image/svg+xml,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="${colour}"/></svg>`,
    )}`;

export const WithCustomCategories = meta.story({
    args: {
        recentEmojis: ["👍", "🎉"],
        customCategories: [
            {
                id: "colours",
                name: "Colours",
                emojis: ["red", "orange", "gold", "green", "teal", "blue", "purple", "pink", "brown"].map((colour) => ({
                    key: `mxc://example.org/${colour}`,
                    shortcode: colour,
                    src: emoticonImage(colour),
                })),
            },
        ],
    },
});

export const Stickers = meta.story({
    args: {
        stickers: true,
        customCategories: [
            {
                id: "colours",
                name: "Colours",
                subtitle: "Made by the storybook",
                emojis: ["red", "orange", "gold", "green", "teal", "blue"].map((colour) => ({
                    key: `mxc://example.org/${colour}`,
                    shortcode: colour,
                    src: emoticonImage(colour),
                })),
            },
        ],
    },
});
