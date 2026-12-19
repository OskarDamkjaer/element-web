/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import type { ImageInfo } from "matrix-js-sdk/src/types";
import type { ImagePackUsage } from "../@types/image-packs";

/**
 * An image of an image pack, usable as a custom emoticon or a sticker.
 */
export interface ImagePackImage {
    /** The shortcode of the image, unique within its pack, e.g. `wave`. */
    shortcode: string;
    /** The `mxc://` URL of the image. */
    url: string;
    /** A description of the image. */
    body?: string;
    /** Metadata of the image. */
    info?: ImageInfo;
}

/**
 * An image pack, defined by an `m.room.image_pack` state event.
 */
export interface ImagePack {
    /** The ID of the room defining the pack. */
    roomId: string;
    /** The state key of the pack's event, identifying the pack within its room. */
    stateKey: string;
    /** The name of the pack, or of its room if the pack has none. */
    displayName?: string;
    /** The `mxc://` URL of the pack's avatar, or of its room's if the pack has none. */
    avatarUrl?: string;
    /** What the images can be used as. Empty if they can be used as anything. */
    usage: string[];
    /** Who made the images, for crediting them. */
    attribution?: string;
    /** The images of the pack, sorted by shortcode. */
    images: ImagePackImage[];
    /** Whether the user enabled the pack in all their rooms, through their `m.image_pack.rooms` account data. */
    isEnabledGlobally: boolean;
}

/**
 * Whether the images of a pack can be used in a given way.
 *
 * @param pack - The image pack.
 * @param usage - The way to use them, as emoticons or stickers.
 * @returns True if the pack lists the usage, or lists none.
 */
export function isPackUsableAs(pack: ImagePack, usage: ImagePackUsage): boolean {
    return pack.usage.length === 0 || pack.usage.includes(usage);
}

/**
 * Get the alt text of an image sent as a custom emoticon.
 *
 * @param image - The image.
 * @returns Its description, or its shortcode if it has none, as the spec asks.
 */
export function getEmoticonAltText(image: ImagePackImage): string {
    return image.body || image.shortcode;
}
