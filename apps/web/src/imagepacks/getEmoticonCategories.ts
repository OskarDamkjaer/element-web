/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import type { CustomEmojiCategory } from "@element-hq/web-shared-components";
import type { Room } from "matrix-js-sdk/src/matrix";
import SettingsStore from "../settings/SettingsStore";
import { getAvailableImagePacks } from "./getAvailableImagePacks";
import { isPackUsableAs } from "./ImagePack";
import { getEmoticonThumbnailUrl } from "./getEmoticonThumbnailUrl";

/**
 * Get the custom emoticons usable in a room as categories for the emoji picker, one per image pack.
 * The key of each emoji is the `mxc://` URL of its image.
 *
 * @param room - The room to use the emoticons in.
 * @returns The categories, or undefined with image packs disabled.
 */
export function getEmoticonCategories(room: Room): CustomEmojiCategory[] | undefined {
    if (!SettingsStore.getValue("feature_image_packs")) return undefined;

    return getAvailableImagePacks(room)
        .filter((pack) => isPackUsableAs(pack, "emoticon"))
        .map((pack) => ({
            id: `${pack.roomId} ${pack.stateKey}`,
            name: pack.displayName ?? pack.stateKey,
            emojis: pack.images.map((image) => ({
                key: image.url,
                shortcode: image.shortcode,
                src: getEmoticonThumbnailUrl(image.url, room.client) ?? "",
                label: image.body,
            })),
        }));
}
