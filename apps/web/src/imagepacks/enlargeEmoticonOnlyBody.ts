/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

// The most emoticons a message can have and still be shown large
const MAX_LARGE_EMOTICONS = 30;

// The height of the thumbnails to load for large emoticons: twice the height they're shown at, for sharp images
// on high density screens.
const LARGE_THUMBNAIL_HEIGHT = "96";

/**
 * Prepare the sanitised HTML of a message made only of custom emoticons, and possibly emoji, for showing them large.
 *
 * @param html - The sanitised HTML of the message.
 * @param isEmojiOnly - Whether some text, without its whitespace, is made only of emoji.
 * @returns The HTML with larger thumbnails for its emoticons, or null if the message has anything else in it, has
 * no emoticons or has too many of them.
 */
export function enlargeEmoticonOnlyBody(html: string, isEmojiOnly: (text: string) => boolean): string | null {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const emoticons = [...doc.body.querySelectorAll<HTMLImageElement>("img[data-mx-emoticon]")];
    if (emoticons.length === 0 || emoticons.length > MAX_LARGE_EMOTICONS) return null;

    // Apart from the emoticons, only paragraphs and line breaks are allowed
    const others = [...doc.body.querySelectorAll("*")].filter(
        (element) => !emoticons.includes(element as HTMLImageElement) && !["P", "BR"].includes(element.tagName),
    );
    if (others.length > 0) return null;

    const text = (doc.body.textContent ?? "").replace(/[\u200B\s]/g, "");
    if (text && !isEmojiOnly(text)) return null;

    for (const img of emoticons) {
        const src = img.getAttribute("src");
        if (!src || !URL.canParse(src)) continue;
        const url = new URL(src);
        if (url.searchParams.has("height")) {
            url.searchParams.set("height", LARGE_THUMBNAIL_HEIGHT);
            img.setAttribute("src", url.href);
        }
    }
    return doc.body.innerHTML;
}
