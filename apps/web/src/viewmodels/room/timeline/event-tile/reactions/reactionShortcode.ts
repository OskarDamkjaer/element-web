/*
 * Copyright 2026 Element Creations Ltd.
 *
 * SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
 * Please see LICENSE files in the repository root for full details.
 */

import { UnstableValue } from "matrix-js-sdk/src/NamespacedValue";
import { type IContent } from "matrix-js-sdk/src/matrix";

export const REACTION_SHORTCODE_KEY = new UnstableValue("shortcode", "com.beeper.reaction.shortcode");

// The longest shortcode that the spec allows
const MAX_SHORTCODE_LENGTH = 100;

/**
 * Get the shortcode that a reaction to a custom emoticon was sent with. Anyone can put anything there, so only
 * text of a reasonable length counts.
 *
 * @param content - The content of the reaction event.
 * @returns The shortcode, or undefined if there is none or it isn't usable.
 */
export function getReactionShortcode(content: IContent): string | undefined {
    const shortcode: unknown = content[REACTION_SHORTCODE_KEY.name] ?? content[REACTION_SHORTCODE_KEY.altName];
    if (typeof shortcode !== "string") return undefined;
    return shortcode.length > 0 && shortcode.length <= MAX_SHORTCODE_LENGTH ? shortcode : undefined;
}
