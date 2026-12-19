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

interface Props {
    /** The room whose packs to list. */
    room: Room;
}

/**
 * Whether a room defines image packs, and so whether to show {@link ImagePacksRoomSettingsTab} for it.
 */
export function roomHasImagePacks(room: Room): boolean {
    return getRoomImagePacks(room).length > 0;
}

/**
 * A room settings tab listing the emoji and sticker packs that the room defines.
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
