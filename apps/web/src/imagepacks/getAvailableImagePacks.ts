/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import { sortBy, uniqBy } from "lodash";
import { EventType, type MatrixClient, type MatrixEvent, type Room } from "matrix-js-sdk/src/matrix";
import { type ImageInfo, KnownMembership } from "matrix-js-sdk/src/types";

import { IMAGE_PACK_ROOMS_EVENT_TYPE, ROOM_IMAGE_PACK_EVENT_TYPE } from "../@types/image-packs";
import { filterBoolean } from "../utils/arrays";
import { type ImagePack, type ImagePackImage } from "./ImagePack";

/**
 * Get the image packs that can be used in a room, in the order in which the spec recommends presenting them:
 *
 * 1. The packs that the user enabled in all their rooms through their `m.image_pack.rooms` account data.
 *    The packs of rooms the user hasn't joined are skipped, as their images can't be accessed.
 * 2. The packs defined in the room's state.
 * 3. The packs defined in the room's canonical space, then in that space's canonical space, and so on, as long as
 *    the user has joined them.
 *
 * The packs of the same room are sorted by state key. A pack that would appear more than once is only returned
 * the first time, and packs without images are skipped.
 *
 * The packs are read from the current state of their rooms, so call this again to see later changes.
 *
 * @param room - The room to use the packs in.
 * @param includeEmpty - Whether to return the packs without images too, for changing them. Defaults to false.
 * @returns The usable image packs.
 */
export function getAvailableImagePacks(room: Room, includeEmpty = false): ImagePack[] {
    const client = room.client;
    const enabledPacks = getEnabledPacks(client);
    const packs: ImagePack[] = [];

    for (const [roomId, stateKeys] of sortBy([...enabledPacks], ([roomId]) => roomId)) {
        const packRoom = client.getRoom(roomId);
        if (packRoom?.getMyMembership() !== KnownMembership.Join) continue;
        const events = [...stateKeys].map((stateKey) =>
            packRoom.currentState.getStateEvents(ROOM_IMAGE_PACK_EVENT_TYPE, stateKey),
        );
        packs.push(...imagePacksFrom(packRoom, filterBoolean(events), enabledPacks));
    }

    packs.push(...imagePacksFrom(room, room.currentState.getStateEvents(ROOM_IMAGE_PACK_EVENT_TYPE), enabledPacks));

    for (const space of getCanonicalSpaces(room)) {
        packs.push(
            ...imagePacksFrom(space, space.currentState.getStateEvents(ROOM_IMAGE_PACK_EVENT_TYPE), enabledPacks),
        );
    }

    return uniqBy(
        packs.filter((pack) => includeEmpty || pack.images.length > 0),
        (pack) => JSON.stringify([pack.roomId, pack.stateKey]),
    );
}

/**
 * Get the packs that the user enabled in all their rooms, as the state keys of the packs by room ID.
 */
function getEnabledPacks(client: MatrixClient): Map<string, Set<string>> {
    // Any client can write this account data, so anything malformed in it is ignored.
    const rooms = client.getAccountData(IMAGE_PACK_ROOMS_EVENT_TYPE)?.getContent()?.rooms;
    if (!isObject(rooms)) return new Map();

    const enabledPacks = new Map<string, Set<string>>();
    for (const [roomId, stateKeys] of Object.entries(rooms)) {
        if (isObject(stateKeys)) enabledPacks.set(roomId, new Set(Object.keys(stateKeys)));
    }
    return enabledPacks;
}

// The longest description and media type of an image that is read. Longer ones are no use, and they are copied
// into the stickers that the user sends.
const MAX_BODY_LENGTH = 250;
const MAX_MIMETYPE_LENGTH = 100;

// How many canonical spaces up to look for packs. The spec asks for a limit.
const MAX_CANONICAL_SPACES = 10;

/**
 * Get the canonical space of a room, then the canonical space of that space, and so on, while the user has joined
 * them. Stops at a loop or after {@link MAX_CANONICAL_SPACES} spaces.
 */
function getCanonicalSpaces(room: Room): Room[] {
    const spaces: Room[] = [];
    const visited = new Set([room.roomId]);
    for (let space = getCanonicalSpace(room); space; space = getCanonicalSpace(space)) {
        if (visited.has(space.roomId) || spaces.length >= MAX_CANONICAL_SPACES) break;
        if (space.getMyMembership() !== KnownMembership.Join) break;
        visited.add(space.roomId);
        spaces.push(space);
    }
    return spaces;
}

/**
 * Get the space that a room's `m.space.parent` state marks as canonical. If several are, the one with the lowest
 * room ID is used, so that every client picks the same one.
 */
function getCanonicalSpace(room: Room): Room | null {
    const parentIds = room.currentState
        .getStateEvents(EventType.SpaceParent)
        .filter((event) => {
            const content = event.getContent();
            return content.canonical === true && Array.isArray(content.via);
        })
        .map((event) => event.getStateKey()!)
        .sort();
    return parentIds.length ? room.client.getRoom(parentIds[0]) : null;
}

/**
 * Turn the `m.room.image_pack` state events of a room into image packs, sorted by state key.
 */
function imagePacksFrom(room: Room, events: MatrixEvent[], enabledPacks: Map<string, Set<string>>): ImagePack[] {
    const packs = filterBoolean(events.map((event) => imagePackFrom(room, event, enabledPacks)));
    return sortBy(packs, (pack) => pack.stateKey);
}

function imagePackFrom(room: Room, event: MatrixEvent, enabledPacks: Map<string, Set<string>>): ImagePack | null {
    const stateKey = event.getStateKey();
    const content = event.getContent<Record<string, unknown>>();
    // Packs are deleted by sending an empty content, which has no images, as do redacted packs.
    if (stateKey === undefined || !isObject(content.images)) return null;

    const meta = isObject(content.pack) ? content.pack : {};
    return {
        roomId: room.roomId,
        stateKey,
        displayName: stringOrUndefined(meta.display_name) ?? room.name,
        avatarUrl: stringOrUndefined(meta.avatar_url) ?? room.getMxcAvatarUrl() ?? undefined,
        usage: Array.isArray(meta.usage) ? meta.usage.filter((usage) => typeof usage === "string") : [],
        attribution: stringOrUndefined(meta.attribution),
        images: imagesFrom(content.images),
        isEnabledGlobally: enabledPacks.get(room.roomId)?.has(stateKey) ?? false,
    };
}

/**
 * Read the images of a pack, sorted by shortcode. Images without an `mxc://` URL are skipped, as they can't be sent.
 */
function imagesFrom(images: Record<string, unknown>): ImagePackImage[] {
    return Object.keys(images)
        .sort()
        .flatMap((shortcode) => {
            const image = images[shortcode];
            if (!isObject(image) || typeof image.url !== "string" || !image.url.startsWith("mxc://")) return [];
            return [
                {
                    shortcode,
                    url: image.url,
                    body: stringOrUndefined(image.body)?.slice(0, MAX_BODY_LENGTH),
                    info: infoFrom(image.info),
                },
            ];
        });
}

/**
 * Read the metadata of an image, keeping only the known fields. It ends up in the stickers the user sends, and
 * whoever can change the pack could put anything in it.
 */
function infoFrom(info: unknown): ImageInfo | undefined {
    if (!isObject(info)) return undefined;
    const result: ImageInfo = {};
    for (const key of ["w", "h", "size"] as const) {
        const value = info[key];
        if (typeof value === "number" && Number.isFinite(value) && value >= 0) result[key] = value;
    }
    if (typeof info.mimetype === "string" && info.mimetype.length <= MAX_MIMETYPE_LENGTH) {
        result.mimetype = info.mimetype;
    }
    return result;
}

function isObject(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringOrUndefined(value: unknown): string | undefined {
    return typeof value === "string" ? value : undefined;
}
