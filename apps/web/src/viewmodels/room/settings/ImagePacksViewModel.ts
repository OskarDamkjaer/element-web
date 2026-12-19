/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import { EventType, type MatrixEvent, type Room, RoomStateEvent } from "matrix-js-sdk/src/matrix";
import {
    BaseViewModel,
    type ImagePacksViewSnapshot,
    type ImagePacksViewModel as ImagePacksViewModelInterface,
} from "@element-hq/web-shared-components";

import { getRoomImagePacks } from "../../../imagepacks/getRoomImagePacks";
import { isPackUsableAs } from "../../../imagepacks/ImagePack";
import { mediaFromMxc } from "../../../customisations/Media";
import { ROOM_IMAGE_PACK_EVENT_TYPE } from "../../../@types/image-packs";

export interface Props {
    /** The room whose packs to list. */
    room: Room;
}

/**
 * View model of the list of the emoji and sticker packs that a room defines.
 */
export class ImagePacksViewModel
    extends BaseViewModel<ImagePacksViewSnapshot, Props>
    implements ImagePacksViewModelInterface
{
    private static readonly computeSnapshot = (room: Room): ImagePacksViewSnapshot => {
        const thumbnail = (url: string, size: number): string =>
            mediaFromMxc(url, room.client).getThumbnailOfSourceHttp(size, size, "scale") ?? "";

        return {
            packs: getRoomImagePacks(room).map((pack) => ({
                id: pack.stateKey,
                name: pack.displayName ?? pack.stateKey,
                avatarSrc: pack.avatarUrl ? thumbnail(pack.avatarUrl, 40) : undefined,
                isEmoji: isPackUsableAs(pack, "emoticon"),
                isStickers: isPackUsableAs(pack, "sticker"),
                attribution: pack.attribution,
                images: pack.images.map((image) => ({ shortcode: image.shortcode, src: thumbnail(image.url, 48) })),
            })),
            isEncrypted: room.hasEncryptionStateEvent(),
        };
    };

    public constructor(props: Props) {
        super(props, ImagePacksViewModel.computeSnapshot(props.room));
        this.disposables.trackListener(props.room.currentState, RoomStateEvent.Events, this.onRoomStateEvent);
    }

    private onRoomStateEvent = (...args: unknown[]): void => {
        const [event] = args as [MatrixEvent];
        const type = event.getType();
        if (type !== ROOM_IMAGE_PACK_EVENT_TYPE && type !== EventType.RoomEncryption) return;
        this.snapshot.set(ImagePacksViewModel.computeSnapshot(this.props.room));
    };
}
