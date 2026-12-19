/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "test-utils-rtl";
import { JoinRule } from "matrix-js-sdk/src/matrix";
import { createTestClient, mkStubRoom } from "test-utils";

import { useCustomReactionImagesVisible } from "./useCustomReactionImagesVisible";
import { MediaPreviewValue } from "../@types/media_preview";
import MediaPreviewConfigController from "../settings/controllers/MediaPreviewConfigController";
import SettingsStore from "../settings/SettingsStore";

describe("useCustomReactionImagesVisible", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it.each([
        [MediaPreviewValue.On, JoinRule.Public, true],
        [MediaPreviewValue.Off, JoinRule.Invite, false],
        [MediaPreviewValue.Private, JoinRule.Invite, true],
        [MediaPreviewValue.Private, JoinRule.Public, false],
    ])("with media previews %s in a room with join rule %s, gives %s", (mediaPreviews, joinRule, visible) => {
        const room = mkStubRoom("!room:server", undefined, createTestClient());
        room.currentState.getJoinRule = vi.fn().mockReturnValue(joinRule);
        const getValue = SettingsStore.getValue;
        vi.spyOn(SettingsStore, "getValue").mockImplementation((setting, ...args) =>
            setting === "mediaPreviewConfig"
                ? { ...MediaPreviewConfigController.default, media_previews: mediaPreviews }
                : getValue(setting, ...args),
        );

        expect(renderHook(() => useCustomReactionImagesVisible(room)).result.current).toBe(visible);
    });
});
