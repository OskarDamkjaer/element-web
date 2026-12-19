/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EventType, type IContent, Room } from "matrix-js-sdk/src/matrix";
import { mkEvent, stubClient } from "test-utils";

import { ImagePacksViewModel } from "./ImagePacksViewModel";
import { ROOM_IMAGE_PACK_EVENT_TYPE } from "../../../@types/image-packs";
import { mediaFromMxc } from "../../../customisations/Media";

describe("ImagePacksViewModel", () => {
    const client = stubClient();
    let room: Room;
    let vm: ImagePacksViewModel | undefined;

    function addPack(target: Room, stateKey: string, content: IContent): void {
        target.currentState.setStateEvents([
            mkEvent({
                event: true,
                type: ROOM_IMAGE_PACK_EVENT_TYPE,
                room: target.roomId,
                user: client.getSafeUserId(),
                skey: stateKey,
                content,
            }),
        ]);
    }

    const thumbnail = (url: string, size: number): string | null =>
        mediaFromMxc(url, client).getThumbnailOfSourceHttp(size, size, "scale");

    beforeEach(() => {
        room = new Room("!room:server", client, client.getSafeUserId());
        room.name = "Room name";
    });

    afterEach(() => {
        vm?.dispose();
        vm = undefined;
    });

    it("lists the room's packs, sorted by state key", () => {
        addPack(room, "b", {
            pack: { display_name: "Stickers", usage: ["sticker"], attribution: "By someone" },
            images: { wave: { url: "mxc://server/wave" } },
        });
        addPack(room, "a", {
            pack: { avatar_url: "mxc://server/avatar" },
            images: { smile: { url: "mxc://server/smile" }, frown: { url: "mxc://server/frown" } },
        });

        vm = new ImagePacksViewModel({ room });

        expect(vm.getSnapshot()).toEqual({
            packs: [
                {
                    id: "a",
                    // Packs without a name are named after their room
                    name: "Room name",
                    avatarSrc: thumbnail("mxc://server/avatar", 40),
                    isEmoji: true,
                    isStickers: true,
                    attribution: undefined,
                    images: [
                        { shortcode: "frown", src: thumbnail("mxc://server/frown", 48) },
                        { shortcode: "smile", src: thumbnail("mxc://server/smile", 48) },
                    ],
                },
                {
                    id: "b",
                    name: "Stickers",
                    avatarSrc: undefined,
                    isEmoji: false,
                    isStickers: true,
                    attribution: "By someone",
                    images: [{ shortcode: "wave", src: thumbnail("mxc://server/wave", 48) }],
                },
            ],
            isEncrypted: false,
        });
    });

    it("updates when a pack of the room changes", () => {
        vm = new ImagePacksViewModel({ room });
        const listener = vi.fn();
        vm.subscribe(listener);
        expect(vm.getSnapshot().packs).toEqual([]);

        addPack(room, "", { pack: { display_name: "New" }, images: { a: { url: "mxc://server/a" } } });

        expect(listener).toHaveBeenCalled();
        expect(vm.getSnapshot().packs.map((pack) => pack.name)).toEqual(["New"]);
    });

    it("updates when the room gets encrypted", () => {
        vm = new ImagePacksViewModel({ room });
        expect(vm.getSnapshot().isEncrypted).toBe(false);

        room.currentState.setStateEvents([
            mkEvent({
                event: true,
                type: EventType.RoomEncryption,
                room: room.roomId,
                user: client.getSafeUserId(),
                skey: "",
                content: { algorithm: "m.megolm.v1.aes-sha2" },
            }),
        ]);

        expect(vm.getSnapshot().isEncrypted).toBe(true);
    });

    it("stops listening once disposed", () => {
        vm = new ImagePacksViewModel({ room });
        const listener = vi.fn();
        vm.subscribe(listener);
        vm.dispose();

        addPack(room, "", { images: { a: { url: "mxc://server/a" } } });

        expect(listener).not.toHaveBeenCalled();
    });
});
