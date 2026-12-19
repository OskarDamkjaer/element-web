/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import type { MatrixClient } from "matrix-js-sdk/src/matrix";
import { mediaFromMxc } from "../customisations/Media";
import SettingsStore from "../settings/SettingsStore";

/**
 * Get the thumbnail URL for showing a custom emoticon.
 * It is the thumbnail the timeline uses for received emoticons, so the browser only loads it once.
 *
 * @param url - The `mxc://` URL of the emoticon.
 * @param client - The client to build the URL with.
 * @returns The URL, or null if the `mxc://` URL is invalid.
 */
export function getEmoticonThumbnailUrl(url: string, client: MatrixClient): string | null {
    return mediaFromMxc(url, client).getThumbnailOfSourceHttp(800, 32, "scale", SettingsStore.getValue("autoplayGifs"));
}
