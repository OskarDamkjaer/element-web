/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import { sortBy } from "lodash";
import { type Room } from "matrix-js-sdk/src/matrix";

import { getAvailableImagePacks } from "./getAvailableImagePacks";
import { type ImagePack } from "./ImagePack";

/**
 * Get the image packs that a room defines, sorted by state key.
 *
 * @param room - The room whose packs to get.
 * @param includeEmpty - Whether to return the packs without images too, for changing them. Defaults to false.
 * @returns The room's own packs, without those of its spaces or of other rooms.
 */
export function getRoomImagePacks(room: Room, includeEmpty = false): ImagePack[] {
    const packs = getAvailableImagePacks(room, includeEmpty).filter((pack) => pack.roomId === room.roomId);
    return sortBy(packs, (pack) => pack.stateKey);
}
