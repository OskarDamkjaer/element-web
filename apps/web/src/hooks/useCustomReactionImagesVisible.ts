/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import { JoinRule, type Room } from "matrix-js-sdk/src/matrix";

import { useSettingValue } from "./useSettings";
import { useRoomState } from "./useRoomState";
import { MediaPreviewValue } from "../@types/media_preview";

const PRIVATE_JOIN_RULES = [JoinRule.Invite, JoinRule.Knock, JoinRule.KnockRestricted, JoinRule.Restricted];

/**
 * Whether the images of custom reactions in a room may be loaded, going by the user's media preview setting.
 * Anyone in a room can react with any image, so this doesn't depend on who sent the event reacted to.
 *
 * @param room - The room of the reactions.
 * @returns True if the images may be shown.
 */
export function useCustomReactionImagesVisible(room?: Room): boolean {
    const mediaPreviewSetting = useSettingValue("mediaPreviewConfig", room?.roomId);
    const joinRule = useRoomState(room, (state) => state.getJoinRule());
    switch (mediaPreviewSetting.media_previews) {
        case MediaPreviewValue.On:
            return true;
        case MediaPreviewValue.Private:
            return !!joinRule && PRIVATE_JOIN_RULES.includes(joinRule);
        default:
            return false;
    }
}
