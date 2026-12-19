/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

// The longest shortcode that the spec allows
const MAX_LENGTH = 100;

/**
 * Make a shortcode for an image added to a pack out of the name of its file, e.g. `party_cat` for `Party cat.png`.
 * Characters that the spec doesn't allow in shortcodes become underscores.
 *
 * @param fileName - The name of the file.
 * @param taken - The shortcodes already in the pack.
 * @returns A shortcode that isn't taken, with a number at its end if the one of the file name is.
 */
export function getShortcodeForFile(fileName: string, taken: Set<string>): string {
    const base =
        fileName
            .replace(/\.[^.]*$/, "")
            .replace(/[^A-Za-z0-9_-]+/g, "_")
            .replace(/^_+|_+$/g, "")
            .slice(0, MAX_LENGTH) || "image";

    let shortcode = base;
    for (let i = 2; taken.has(shortcode); i++) {
        const suffix = `_${i}`;
        shortcode = base.slice(0, MAX_LENGTH - suffix.length) + suffix;
    }
    return shortcode;
}
