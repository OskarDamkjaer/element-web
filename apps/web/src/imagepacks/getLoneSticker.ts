/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import type { Room } from "matrix-js-sdk/src/matrix";
import type EditorModel from "../editor/model";
import { Type } from "../editor/parts";
import SettingsStore from "../settings/SettingsStore";
import { getAvailableImagePacks } from "./getAvailableImagePacks";
import { type ImagePackImage, isPackUsableAs } from "./ImagePack";

// The height in pixels at which a message made only of emoticons shows them
const LARGE_EMOTICON_HEIGHT = 48;

/**
 * Get the image to send as a sticker in place of a message made of a single custom emoticon and nothing else.
 *
 * @param model - The message being sent.
 * @param room - The room it is sent to.
 * @returns The image of the emoticon, if the message is a lone emoticon from a pack that can be used for stickers,
 * and the image isn't known to be too small for one.
 */
export function getLoneSticker(model: EditorModel, room: Room): ImagePackImage | undefined {
    if (!SettingsStore.getValue("feature_image_packs")) return undefined;

    // Whitespace around the emoticon doesn't count
    const parts = model.parts.filter((part) => part.type === Type.Newline || part.text.trim() !== "");
    if (parts.length !== 1) return undefined;
    const [part] = parts;
    if (part.type !== Type.Emoticon) return undefined;

    const image = getAvailableImagePacks(room)
        .filter((pack) => isPackUsableAs(pack, "sticker"))
        .flatMap((pack) => pack.images)
        .find((image) => image.url === part.url && image.shortcode === part.shortcode);

    // Stickers are shown at the size of their image, so a small one is larger as an emoticon
    const height = image?.info?.h;
    if (typeof height === "number" && height <= LARGE_EMOTICON_HEIGHT) return undefined;
    return image;
}
