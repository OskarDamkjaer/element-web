/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ClientEvent, EventType, type IContent, MatrixEvent, Room } from "matrix-js-sdk/src/matrix";
import { flushPromises, mkEvent, stubClient } from "test-utils";

import { ImagePacksViewModel } from "./ImagePacksViewModel";
import { IMAGE_PACK_ROOMS_EVENT_TYPE, ROOM_IMAGE_PACK_EVENT_TYPE } from "../../../@types/image-packs";
import { mediaFromMxc } from "../../../customisations/Media";
import Modal from "../../../Modal";
import { shrinkImage } from "../../../imagepacks/shrinkImage";

vi.mock("../../../imagepacks/getImageSize", () => ({ getImageSize: vi.fn().mockResolvedValue({ w: 64, h: 48 }) }));
vi.mock("../../../imagepacks/shrinkImage", () => ({ shrinkImage: vi.fn() }));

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
        vi.spyOn(room.currentState, "maySendStateEvent").mockReturnValue(true);
        vi.mocked(client.sendStateEvent).mockClear().mockResolvedValue({ event_id: "$event" });
        vi.mocked(client.setAccountData).mockClear().mockResolvedValue({});
        vi.mocked(client.getAccountData).mockReturnValue(undefined);
        vi.mocked(client.uploadContent).mockReset();
        vi.mocked(shrinkImage)
            .mockReset()
            .mockImplementation(async (file) => file);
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
                    isEnabledGlobally: false,
                },
                {
                    id: "b",
                    name: "Stickers",
                    avatarSrc: undefined,
                    isEmoji: false,
                    isStickers: true,
                    attribution: "By someone",
                    images: [{ shortcode: "wave", src: thumbnail("mxc://server/wave", 48) }],
                    isEnabledGlobally: false,
                },
            ],
            isEncrypted: false,
            canEdit: true,
            isBusy: false,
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

    it("lists packs without images, to add images to them", () => {
        addPack(room, "empty", { pack: { display_name: "Empty" }, images: {} });
        addPack(room, "deleted", {});
        vm = new ImagePacksViewModel({ room });
        expect(vm.getSnapshot().packs.map((pack) => pack.id)).toEqual(["empty"]);
    });

    it("tells whether the user can change the packs, and updates with the power levels", () => {
        vi.mocked(room.currentState.maySendStateEvent).mockReturnValue(false);
        vm = new ImagePacksViewModel({ room });
        expect(vm.getSnapshot().canEdit).toBe(false);
        expect(room.currentState.maySendStateEvent).toHaveBeenCalledWith(
            ROOM_IMAGE_PACK_EVENT_TYPE,
            client.getSafeUserId(),
        );

        vi.mocked(room.currentState.maySendStateEvent).mockReturnValue(true);
        room.currentState.setStateEvents([
            mkEvent({
                event: true,
                type: EventType.RoomPowerLevels,
                room: room.roomId,
                user: client.getSafeUserId(),
                skey: "",
                content: {},
            }),
        ]);
        expect(vm.getSnapshot().canEdit).toBe(true);
    });

    describe("using a pack in all rooms", () => {
        const accountData = (content: IContent): MatrixEvent =>
            new MatrixEvent({ type: IMAGE_PACK_ROOMS_EVENT_TYPE, content });

        beforeEach(() => {
            addPack(room, "a", { images: { smile: { url: "mxc://server/smile" } } });
        });

        it("updates when the account data changes", () => {
            vm = new ImagePacksViewModel({ room });
            expect(vm.getSnapshot().packs[0].isEnabledGlobally).toBe(false);

            const event = accountData({ rooms: { [room.roomId]: { a: {} } } });
            vi.mocked(client.getAccountData).mockReturnValue(event);
            client.emit(ClientEvent.AccountData, event);

            expect(vm.getSnapshot().packs[0].isEnabledGlobally).toBe(true);
        });

        it("adds the pack to the account data, keeping what is there", async () => {
            vi.mocked(client.getAccountData).mockReturnValue(
                accountData({ rooms: { "!other:server": { "": {} }, [room.roomId]: { b: {} } }, other: 1 }),
            );
            vm = new ImagePacksViewModel({ room });

            vm.setEnabledGlobally("a", true);
            await flushPromises();

            expect(client.setAccountData).toHaveBeenCalledWith(IMAGE_PACK_ROOMS_EVENT_TYPE, {
                rooms: { "!other:server": { "": {} }, [room.roomId]: { a: {}, b: {} } },
                other: 1,
            });
        });

        it("removes the pack from the account data, and its room once it has no packs left", async () => {
            vi.mocked(client.getAccountData).mockReturnValue(
                accountData({ rooms: { "!other:server": { "": {} }, [room.roomId]: { a: {} } } }),
            );
            vm = new ImagePacksViewModel({ room });

            vm.setEnabledGlobally("a", false);
            await flushPromises();

            expect(client.setAccountData).toHaveBeenCalledWith(IMAGE_PACK_ROOMS_EVENT_TYPE, {
                rooms: { "!other:server": { "": {} } },
            });
        });

        it("replaces malformed account data", async () => {
            vi.mocked(client.getAccountData).mockReturnValue(accountData({ rooms: "nope" }));
            vm = new ImagePacksViewModel({ room });

            vm.setEnabledGlobally("a", true);
            await flushPromises();

            expect(client.setAccountData).toHaveBeenCalledWith(IMAGE_PACK_ROOMS_EVENT_TYPE, {
                rooms: { [room.roomId]: { a: {} } },
            });
        });
    });

    describe("changing packs", () => {
        const png = (name: string): File => new File(["image"], name, { type: "image/png" });

        it.each([
            ["emoji and stickers", { emoji: true, stickers: true }, { display_name: "Party Cats!" }],
            ["emoji", { emoji: true, stickers: false }, { display_name: "Party Cats!", usage: ["emoticon"] }],
            ["stickers", { emoji: false, stickers: true }, { display_name: "Party Cats!", usage: ["sticker"] }],
        ])("creates an empty pack of %s under a state key made from its name", async (_, usage, pack) => {
            vm = new ImagePacksViewModel({ room });

            vm.createPack("Party Cats!", usage);
            expect(vm.getSnapshot().isBusy).toBe(true);
            await flushPromises();

            expect(client.sendStateEvent).toHaveBeenCalledWith(
                room.roomId,
                ROOM_IMAGE_PACK_EVENT_TYPE,
                { pack, images: {} },
                "party-cats",
            );
            expect(vm.getSnapshot().isBusy).toBe(false);
            expect(vm.getSnapshot().error).toBeUndefined();
        });

        it("numbers the state key of a new pack when a pack has it, unless that one is deleted", async () => {
            addPack(room, "cats", { images: {} });
            addPack(room, "dogs", {});
            vm = new ImagePacksViewModel({ room });

            vm.createPack("Cats", { emoji: true, stickers: true });
            await flushPromises();
            vm.createPack("Dogs", { emoji: true, stickers: true });
            await flushPromises();
            vm.createPack("猫", { emoji: true, stickers: true });
            await flushPromises();

            expect(vi.mocked(client.sendStateEvent).mock.calls.map((call) => call[3])).toEqual([
                "cats-2",
                "dogs",
                "pack",
            ]);
        });

        it("uploads images and adds them to the pack under shortcodes made from their file names", async () => {
            addPack(room, "a", {
                pack: { display_name: "Pack" },
                images: { wave: { url: "mxc://server/wave", body: "A wave" } },
                unknown: true,
            });
            vi.mocked(client.uploadContent)
                .mockResolvedValueOnce({ content_uri: "mxc://server/new1" })
                .mockResolvedValueOnce({ content_uri: "mxc://server/new2" });
            vm = new ImagePacksViewModel({ room });

            vm.addImages("a", [
                png("wave.png"),
                new File(["text"], "notes.txt", { type: "text/plain" }),
                png("Cat.png"),
            ]);
            await flushPromises();

            expect(client.uploadContent).toHaveBeenCalledTimes(2);
            const info = { w: 64, h: 48, mimetype: "image/png", size: 5 };
            expect(client.sendStateEvent).toHaveBeenCalledWith(
                room.roomId,
                ROOM_IMAGE_PACK_EVENT_TYPE,
                {
                    pack: { display_name: "Pack" },
                    images: {
                        wave: { url: "mxc://server/wave", body: "A wave" },
                        wave_2: { url: "mxc://server/new1", info },
                        Cat: { url: "mxc://server/new2", info },
                    },
                    unknown: true,
                },
                "a",
            );
            expect(vm.getSnapshot().error).toBeUndefined();
        });

        it("shows an error and leaves the pack alone when an upload fails", async () => {
            addPack(room, "a", { images: {} });
            vi.mocked(client.uploadContent).mockRejectedValue(new Error("Too large"));
            vm = new ImagePacksViewModel({ room });

            vm.addImages("a", [png("wave.png")]);
            await flushPromises();

            expect(client.sendStateEvent).not.toHaveBeenCalled();
            expect(vm.getSnapshot()).toMatchObject({ isBusy: false, error: "The images couldn't be added." });
        });

        it("uploads the scaled down image", async () => {
            addPack(room, "a", { images: {} });
            const small = png("small.png");
            vi.mocked(shrinkImage).mockResolvedValue(small);
            vi.mocked(client.uploadContent).mockResolvedValue({ content_uri: "mxc://server/new" });
            vm = new ImagePacksViewModel({ room });

            vm.addImages("a", [new File(["a large image"], "large.png", { type: "image/png" })]);
            await flushPromises();

            // Without its file name, which would stay on the media
            expect(client.uploadContent).toHaveBeenCalledWith(small, { includeFilename: false });
            const content = vi.mocked(client.sendStateEvent).mock.calls[0][2] as IContent;
            expect(content.images.large.info.size).toBe(small.size);
        });

        it("uploads nothing when one of the images is too large", async () => {
            addPack(room, "a", { images: {} });
            const large = png("large.gif");
            Object.defineProperty(large, "size", { value: 5 * 1024 * 1024 + 1 });
            vm = new ImagePacksViewModel({ room });

            vm.addImages("a", [png("wave.png"), large]);
            await flushPromises();

            expect(client.uploadContent).not.toHaveBeenCalled();
            expect(client.sendStateEvent).not.toHaveBeenCalled();
            expect(vm.getSnapshot()).toMatchObject({
                isBusy: false,
                error: "large.gif is too large. Images can be up to 5 MB.",
            });
        });

        it("uploads nothing when the pack has no room for the images", async () => {
            addPack(room, "a", { images: { wave: { url: "mxc://server/wave", body: "a".repeat(59700) } } });
            vm = new ImagePacksViewModel({ room });

            vm.addImages("a", [png("one.png"), png("two.png")]);
            await flushPromises();

            expect(client.uploadContent).not.toHaveBeenCalled();
            expect(vm.getSnapshot()).toMatchObject({
                isBusy: false,
                error: "This pack is full. Create another pack for more images.",
            });
        });

        it("leaves the pack alone when the images turn out not to fit in it", async () => {
            addPack(room, "a", { images: { wave: { url: "mxc://server/wave", body: "a".repeat(59700) } } });
            vi.mocked(client.uploadContent).mockResolvedValue({ content_uri: `mxc://server/${"a".repeat(300)}` });
            vm = new ImagePacksViewModel({ room });

            vm.addImages("a", [png("one.png")]);
            await flushPromises();

            expect(client.sendStateEvent).not.toHaveBeenCalled();
            expect(vm.getSnapshot().error).toBe("This pack is full. Create another pack for more images.");
        });

        it("shows an error when none of the files are images", async () => {
            addPack(room, "a", { images: {} });
            vm = new ImagePacksViewModel({ room });

            vm.addImages("a", [new File(["text"], "notes.txt", { type: "text/plain" })]);
            await flushPromises();

            expect(client.uploadContent).not.toHaveBeenCalled();
            expect(vm.getSnapshot().error).toBe("The images couldn't be added.");
        });

        it("renames an image, keeping its place and the rest of the pack", async () => {
            addPack(room, "a", {
                pack: { display_name: "Pack" },
                images: { b: { url: "mxc://server/b", body: "B" }, a: { url: "mxc://server/a" } },
            });
            vm = new ImagePacksViewModel({ room });

            vm.renameImage("a", "b", "bee");
            await flushPromises();

            const content = vi.mocked(client.sendStateEvent).mock.calls[0][2] as IContent;
            expect(content).toEqual({
                pack: { display_name: "Pack" },
                images: { bee: { url: "mxc://server/b", body: "B" }, a: { url: "mxc://server/a" } },
            });
            expect(Object.keys(content.images)).toEqual(["bee", "a"]);
        });

        it.each([
            ["isn't allowed by the spec", "smile", "not allowed"],
            ["is taken", "smile", "frown"],
            ["is for an image that isn't in the pack", "missing", "new"],
        ])("doesn't rename an image when the shortcode %s", async (_, shortcode, newShortcode) => {
            addPack(room, "a", {
                images: { smile: { url: "mxc://server/smile" }, frown: { url: "mxc://server/frown" } },
            });
            vm = new ImagePacksViewModel({ room });

            vm.renameImage("a", shortcode, newShortcode);
            await flushPromises();

            expect(client.sendStateEvent).not.toHaveBeenCalled();
            expect(vm.getSnapshot().error).toBe("The change couldn't be saved.");
        });

        it("removes an image", async () => {
            addPack(room, "a", {
                images: { smile: { url: "mxc://server/smile" }, frown: { url: "mxc://server/frown" } },
            });
            vm = new ImagePacksViewModel({ room });

            vm.removeImage("a", "smile");
            await flushPromises();

            expect(client.sendStateEvent).toHaveBeenCalledWith(
                room.roomId,
                ROOM_IMAGE_PACK_EVENT_TYPE,
                { images: { frown: { url: "mxc://server/frown" } } },
                "a",
            );
        });

        it("shows an error when a change can't be sent, and clears it on the next change", async () => {
            addPack(room, "a", { images: { smile: { url: "mxc://server/smile" } } });
            vi.mocked(client.sendStateEvent).mockRejectedValueOnce(new Error("Forbidden"));
            vm = new ImagePacksViewModel({ room });

            vm.removeImage("a", "smile");
            await flushPromises();
            expect(vm.getSnapshot()).toMatchObject({ isBusy: false, error: "The change couldn't be saved." });

            vm.removeImage("a", "smile");
            expect(vm.getSnapshot().error).toBeUndefined();
            await flushPromises();
        });

        it.each([
            ["deletes a pack by emptying its content once confirmed", true],
            ["keeps a pack when its deletion isn't confirmed", false],
        ])("%s", async (_, confirmed) => {
            addPack(room, "a", { pack: { display_name: "Pack" }, images: { smile: { url: "mxc://server/smile" } } });
            const createDialog = vi.spyOn(Modal, "createDialog").mockReturnValue({
                finished: Promise.resolve([confirmed]),
                close: vi.fn(),
            } as unknown as ReturnType<typeof Modal.createDialog>);
            vm = new ImagePacksViewModel({ room });

            vm.deletePack("a");
            await flushPromises();

            expect(createDialog.mock.calls[0][1]).toMatchObject({
                description: "This deletes Pack and its images for everyone in the room.",
                danger: true,
            });
            if (confirmed) {
                expect(client.sendStateEvent).toHaveBeenCalledWith(room.roomId, ROOM_IMAGE_PACK_EVENT_TYPE, {}, "a");
            } else {
                expect(client.sendStateEvent).not.toHaveBeenCalled();
            }
            expect(vm.getSnapshot().isBusy).toBe(false);
            createDialog.mockRestore();
        });
    });
});
