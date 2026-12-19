/*
 * Copyright 2026 Element Creations Ltd.
 * Copyright 2020 The Matrix.org Foundation C.I.C.
 * Copyright 2019 Tulir Asokan <tulir@maunium.net>
 *
 * SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
 * Please see LICENSE files in the repository root for full details.
 */

import React from "react";
import { type Emoji } from "@matrix-org/emojibase-bindings";
import classNames from "classnames";

import styles from "./EmojiPicker.module.css";
import { type CustomEmoji, isCustomEmoji } from "./CustomEmoji";

interface IProps {
    /**
     * The emoji to preview.
     */
    emoji: Emoji | CustomEmoji;
}

/**
 * A preview of the selected emoji, showing the emoji itself, its name, and its shortcode.
 */
export const Preview: React.FC<IProps> = ({ emoji }) => {
    const shortcode = isCustomEmoji(emoji) ? emoji.shortcode : emoji.shortcodes[0];
    const label = isCustomEmoji(emoji) ? (emoji.label ?? `:${emoji.shortcode}:`) : emoji.label;

    return (
        <div className={styles.footer}>
            <div className={styles.previewEmoji}>
                {isCustomEmoji(emoji) ? <img className={styles.customEmoji} src={emoji.src} alt="" /> : emoji.unicode}
            </div>
            <div className={styles.previewText}>
                <div className={classNames(styles.name, styles.previewName)}>{label}</div>
                <div className={styles.shortcode}>{shortcode}</div>
            </div>
        </div>
    );
};
