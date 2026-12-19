/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import React, { type JSX } from "react";
import { type Room } from "matrix-js-sdk/src/matrix";
import { ImagePacksView, useCreateAutoDisposedViewModel } from "@element-hq/web-shared-components";

import { _t } from "../../../../../languageHandler";
import SettingsTab from "../SettingsTab";
import { SettingsSection } from "../../shared/SettingsSection";
import { ImagePacksViewModel } from "../../../../../viewmodels/room/settings/ImagePacksViewModel";
import { getRoomImagePacks } from "../../../../../imagepacks/getRoomImagePacks";
import { ROOM_IMAGE_PACK_EVENT_TYPE } from "../../../../../@types/image-packs";

interface Props {
    /** The room whose packs to list. */
    room: Room;
}

/**
 * Whether to show {@link ImagePacksRoomSettingsTab} for a room: if it defines image packs, or the user can create them.
 */
export function roomHasImagePacks(room: Room): boolean {
    return (
        getRoomImagePacks(room, true).length > 0 ||
        room.currentState.maySendStateEvent(ROOM_IMAGE_PACK_EVENT_TYPE, room.client.getSafeUserId())
    );
}

/**
 * A room settings tab listing the emoji and sticker packs that the room defines, and changing them.
 */
export function ImagePacksRoomSettingsTab({ room }: Props): JSX.Element {
    const vm = useCreateAutoDisposedViewModel(() => new ImagePacksViewModel({ room }));
    return (
        <SettingsTab>
            <SettingsSection heading={_t("room_settings|image_packs|title")}>
                <ImagePacksView vm={vm} />
            </SettingsSection>
        </SettingsTab>
    );
}
