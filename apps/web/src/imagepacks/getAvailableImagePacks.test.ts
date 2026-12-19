/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

// @vitest-environment happy-dom

import { beforeEach, describe, expect, it, vi } from "vitest";
import { EventType, type IContent, MatrixEvent, Room } from "matrix-js-sdk/src/matrix";
import { KnownMembership } from "matrix-js-sdk/src/types";
import { mkEvent, stubClient } from "test-utils";

import { getAvailableImagePacks } from "./getAvailableImagePacks";
import { IMAGE_PACK_ROOMS_EVENT_TYPE, ROOM_IMAGE_PACK_EVENT_TYPE } from "../@types/image-packs";

describe("getAvailableImagePacks", () => {
    const client = stubClient();
    let rooms: Room[];

    function mkRoom(roomId: string, membership: string = KnownMembership.Join): Room {
        const room = new Room(roomId, client, client.getSafeUserId());
        room.name = `Name of ${roomId}`;
        room.updateMyMembership(membership);
        rooms.push(room);
        return room;
    }

    function addPack(room: Room, stateKey: string, content: IContent): void {
        room.currentState.setStateEvents([
            mkEvent({
                event: true,
                type: ROOM_IMAGE_PACK_EVENT_TYPE,
                room: room.roomId,
                user: client.getSafeUserId(),
                skey: stateKey,
                content,
            }),
        ]);
    }

    function addParent(room: Room, parent: Room, canonical = true): void {
        room.currentState.setStateEvents([
            mkEvent({
                event: true,
                type: EventType.SpaceParent,
                room: room.roomId,
                user: client.getSafeUserId(),
                skey: parent.roomId,
                content: { via: ["server"], canonical },
            }),
        ]);
    }

    function setEnabledPacks(content: IContent): void {
        vi.mocked(client.getAccountData).mockImplementation((type) =>
            type === IMAGE_PACK_ROOMS_EVENT_TYPE ? new MatrixEvent({ type, content }) : undefined,
        );
    }

    const image = (url = "mxc://server/image"): IContent => ({ url });

    /** The room ID and state key of each pack, to compare orders easily. */
    const ids = (room: Room): string[] => getAvailableImagePacks(room).map((pack) => `${pack.roomId} ${pack.stateKey}`);

    beforeEach(() => {
        rooms = [];
        vi.mocked(client.getRoom).mockImplementation((roomId) => rooms.find((room) => room.roomId === roomId) ?? null);
        setEnabledPacks({});
    });

    it("returns enabled packs, then the room's, then its canonical spaces', closest first", () => {
        const room = mkRoom("!room:server");
        const space = mkRoom("!space:server");
        const parentSpace = mkRoom("!parent:server");
        const enabledRoom = mkRoom("!enabled:server");
        addParent(room, space);
        addParent(space, parentSpace);

        addPack(parentSpace, "", { images: { a: image() } });
        addPack(space, "", { images: { a: image() } });
        addPack(room, "b", { images: { a: image() } });
        addPack(room, "a", { images: { a: image() } });
        addPack(enabledRoom, "enabled", { images: { a: image() } });
        addPack(enabledRoom, "not enabled", { images: { a: image() } });
        setEnabledPacks({ rooms: { [enabledRoom.roomId]: { enabled: {} } } });

        expect(ids(room)).toEqual([
            "!enabled:server enabled",
            "!room:server a",
            "!room:server b",
            "!space:server ",
            "!parent:server ",
        ]);
    });

    it("returns each pack once, in its first place", () => {
        const room = mkRoom("!room:server");
        const space = mkRoom("!space:server");
        addParent(room, space);

        addPack(room, "enabled", { images: { a: image() } });
        addPack(room, "other", { images: { a: image() } });
        addPack(space, "", { images: { a: image() } });
        setEnabledPacks({ rooms: { [room.roomId]: { enabled: {} }, [space.roomId]: { "": {} } } });

        expect(ids(room)).toEqual(["!room:server enabled", "!space:server ", "!room:server other"]);
        expect(getAvailableImagePacks(room).map((pack) => pack.isEnabledGlobally)).toEqual([true, true, false]);
    });

    it("only follows the canonical space with the lowest room ID", () => {
        const room = mkRoom("!room:server");
        const otherParent = mkRoom("!a_other:server");
        const firstCanonical = mkRoom("!b_canonical:server");
        const secondCanonical = mkRoom("!c_canonical:server");
        addParent(room, otherParent, false);
        addParent(room, secondCanonical);
        addParent(room, firstCanonical);
        for (const space of [otherParent, firstCanonical, secondCanonical]) {
            addPack(space, "", { images: { a: image() } });
        }

        expect(ids(room)).toEqual(["!b_canonical:server "]);
    });

    it("stops at a canonical space the user hasn't joined, and at loops", () => {
        const room = mkRoom("!room:server");
        const space = mkRoom("!space:server");
        const invitedSpace = mkRoom("!invited:server", KnownMembership.Invite);
        const loopRoom = mkRoom("!loop_room:server");
        const loopSpace = mkRoom("!loop_space:server");
        addParent(room, space);
        addParent(space, invitedSpace);
        addParent(loopRoom, loopSpace);
        addParent(loopSpace, loopRoom);
        for (const packRoom of [space, invitedSpace, loopSpace, loopRoom])
            addPack(packRoom, "", { images: { a: image() } });

        expect(ids(room)).toEqual(["!space:server "]);
        expect(ids(loopRoom)).toEqual(["!loop_room:server ", "!loop_space:server "]);
    });

    it("looks at most 10 canonical spaces up", () => {
        const room = mkRoom("!room:server");
        let child = room;
        for (let i = 0; i < 12; i++) {
            const space = mkRoom(`!space${i}:server`);
            addPack(space, "", { images: { a: image() } });
            addParent(child, space);
            child = space;
        }

        expect(ids(room)).toHaveLength(10);
    });

    it("skips the enabled packs of rooms the user hasn't joined", () => {
        const room = mkRoom("!room:server");
        const leftRoom = mkRoom("!left:server", KnownMembership.Leave);
        addPack(leftRoom, "", { images: { a: image() } });
        setEnabledPacks({ rooms: { [leftRoom.roomId]: { "": {} }, "!unknown:server": { "": {} } } });

        expect(ids(room)).toEqual([]);
    });

    it.each([
        ["no rooms", {}],
        ["rooms that aren't an object", { rooms: ["!room:server"] }],
    ])("ignores enabled packs with %s", (_, content) => {
        const room = mkRoom("!room:server");
        addPack(room, "", { images: { a: image() } });
        setEnabledPacks(content);

        expect(ids(room)).toEqual(["!room:server "]);
    });

    it("skips deleted packs, packs without images and images without an mxc URL", () => {
        const room = mkRoom("!room:server");
        addPack(room, "deleted", {});
        addPack(room, "empty", { images: {} });
        addPack(room, "invalid", { images: { http: image("https://server/image"), none: {}, string: "mxc://a/b" } });
        addPack(room, "valid", { images: { http: image("https://server/image"), valid: image() } });

        const packs = getAvailableImagePacks(room);
        expect(packs.map((pack) => pack.stateKey)).toEqual(["valid"]);
        expect(packs[0].images.map((image) => image.shortcode)).toEqual(["valid"]);
    });

    it("returns the packs without images too when asked to, but not the deleted ones", () => {
        const room = mkRoom("!room:server");
        addPack(room, "deleted", {});
        addPack(room, "empty", { images: {} });
        addPack(room, "valid", { images: { valid: image() } });

        expect(getAvailableImagePacks(room, true).map((pack) => pack.stateKey)).toEqual(["empty", "valid"]);
    });

    it("keeps only the known metadata of an image, and shortens a long description", () => {
        const room = mkRoom("!room:server");
        addPack(room, "", {
            images: {
                wave: {
                    url: "mxc://server/wave",
                    body: "a".repeat(300),
                    info: {
                        w: 32,
                        h: "tall",
                        size: -1,
                        mimetype: "image/png",
                        thumbnail_url: "mxc://server/other",
                        extra: { nested: true },
                    },
                },
            },
        });

        expect(getAvailableImagePacks(room)[0].images).toEqual([
            {
                shortcode: "wave",
                url: "mxc://server/wave",
                body: "a".repeat(250),
                info: { w: 32, mimetype: "image/png" },
            },
        ]);
    });

    it("reads the images sorted by shortcode, and the pack's metadata", () => {
        const room = mkRoom("!room:server");
        const info = { w: 32, h: 32, mimetype: "image/png" };
        addPack(room, "", {
            images: {
                wave: { url: "mxc://server/wave", body: "A waving hand", info },
                blob: { url: "mxc://server/blob", body: 42, info: "big" },
            },
            pack: {
                display_name: "My pack",
                avatar_url: "mxc://server/avatar",
                usage: ["emoticon", 1],
                attribution: "Made by me",
            },
        });

        expect(getAvailableImagePacks(room)).toEqual([
            {
                roomId: room.roomId,
                stateKey: "",
                displayName: "My pack",
                avatarUrl: "mxc://server/avatar",
                usage: ["emoticon"],
                attribution: "Made by me",
                images: [
                    { shortcode: "blob", url: "mxc://server/blob", body: undefined, info: undefined },
                    { shortcode: "wave", url: "mxc://server/wave", body: "A waving hand", info },
                ],
                isEnabledGlobally: false,
            },
        ]);
    });

    it("uses the room's name and avatar for packs without their own", () => {
        const room = mkRoom("!room:server");
        room.currentState.setStateEvents([
            mkEvent({
                event: true,
                type: EventType.RoomAvatar,
                room: room.roomId,
                user: client.getSafeUserId(),
                skey: "",
                content: { url: "mxc://server/room_avatar" },
            }),
        ]);
        addPack(room, "", { images: { a: image() }, pack: { usage: "emoticon" } });

        const [pack] = getAvailableImagePacks(room);
        expect(pack.displayName).toBe("Name of !room:server");
        expect(pack.avatarUrl).toBe("mxc://server/room_avatar");
        expect(pack.usage).toEqual([]);
    });
});
