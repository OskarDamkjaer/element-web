/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import type { ImageInfo } from "matrix-js-sdk/src/types";

// Image packs hold the custom emoticons and stickers that can be used in a room.
// See https://spec.matrix.org/v1.19/client-server-api/#image-packs

/**
 * The type of the state event defining an image pack. Its state key identifies the pack within its room.
 */
export const ROOM_IMAGE_PACK_EVENT_TYPE = "m.room.image_pack";

/**
 * The type of the account data listing the image packs that the user enabled in all their rooms.
 */
export const IMAGE_PACK_ROOMS_EVENT_TYPE = "m.image_pack.rooms";

/**
 * What the images of a pack can be used as. A pack without a usage can be used as both.
 */
export type ImagePackUsage = "emoticon" | "sticker";

/**
 * An image of an `m.room.image_pack` event.
 */
export interface ImagePackImageContent {
    /** The `mxc://` URL of the image. */
    url: string;
    /** A description of the image. */
    body?: string;
    /** Metadata of the image. */
    info?: ImageInfo;
}

/**
 * The content of an `m.room.image_pack` state event.
 */
export interface RoomImagePackEventContent {
    /** The images of the pack, by shortcode. */
    images: Record<string, ImagePackImageContent>;
    /** Metadata of the pack. */
    pack?: {
        display_name?: string;
        avatar_url?: string;
        usage?: ImagePackUsage[];
        attribution?: string;
    };
}

/**
 * The content of the `m.image_pack.rooms` account data.
 */
export interface ImagePackRoomsEventContent {
    /** The state keys of the enabled packs, by the ID of the room defining them. */
    rooms: Record<string, Record<string, object>>;
}
