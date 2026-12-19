/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import type { MatrixClient } from "matrix-js-sdk/src/matrix";
import { mediaFromMxc } from "../customisations/Media";
import SettingsStore from "../settings/SettingsStore";

/**
 * Get the thumbnail URL for showing an image pack sticker in the sticker picker.
 * Animated stickers only move when GIFs play automatically.
 *
 * @param url - The `mxc://` URL of the sticker.
 * @param client - The client to build the URL with.
 * @returns The URL, or null if the `mxc://` URL is invalid.
 */
export function getStickerThumbnailUrl(url: string, client: MatrixClient): string | null {
    return mediaFromMxc(url, client).getThumbnailOfSourceHttp(
        128,
        128,
        "scale",
        SettingsStore.getValue("autoplayGifs"),
    );
}
