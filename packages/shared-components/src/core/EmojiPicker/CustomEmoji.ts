/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import { type Emoji as IEmoji } from "@matrix-org/emojibase-bindings";

/**
 * A custom emoji shown as an image, such as an emoticon from an image pack.
 */
export interface CustomEmoji {
    /** The value passed to `onChoose`, and the emoji's key in the selected and disabled sets. */
    key: string;
    /** The shortcode of the emoji, without colons. Used to search for it and to describe it. */
    shortcode: string;
    /** The URL of the image to show. */
    src: string;
    /** A description of the emoji, shown when previewing it. */
    label?: string;
}

/**
 * A category of custom emoji, shown after the recently used emoji.
 */
export interface CustomEmojiCategory {
    /** An ID for the category, unique among the custom categories. */
    id: string;
    /** The name of the category, shown as its heading. */
    name: string;
    /** A line shown under the name, such as who made the emoji. */
    subtitle?: string;
    /** The emoji of the category, in the order to show them in. */
    emojis: CustomEmoji[];
}

/**
 * Whether an emoji of the picker is a custom one rather than a unicode one.
 */
export function isCustomEmoji(emoji: IEmoji | CustomEmoji): emoji is CustomEmoji {
    return "src" in emoji;
}

/**
 * The key of an emoji of the picker: the unicode emoji, or the key of the custom emoji.
 */
export function getEmojiKey(emoji: IEmoji | CustomEmoji): string {
    return isCustomEmoji(emoji) ? emoji.key : emoji.unicode;
}

/**
 * Filter custom emoji by the (already lower-cased and trimmed) query, matching anywhere in their shortcode.
 *
 * @param emojis - The emoji to filter.
 * @param lcFilter - The lower-cased and trimmed filter string.
 * @returns The emoji matching the filter, or all of them for an empty filter.
 */
export function filterCustomEmojis(emojis: CustomEmoji[], lcFilter: string): CustomEmoji[] {
    if (lcFilter === "") return emojis;
    return emojis.filter((emoji) => emoji.shortcode.toLowerCase().includes(lcFilter));
}
