/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import {
    ClientEvent,
    EventType,
    type IContent,
    type MatrixEvent,
    type Room,
    RoomStateEvent,
} from "matrix-js-sdk/src/matrix";
import { logger } from "matrix-js-sdk/src/logger";
import {
    BaseViewModel,
    type ImagePacksViewSnapshot,
    type ImagePacksViewUsage,
    type ImagePacksViewModel as ImagePacksViewModelInterface,
} from "@element-hq/web-shared-components";

import { getRoomImagePacks } from "../../../imagepacks/getRoomImagePacks";
import { isPackUsableAs } from "../../../imagepacks/ImagePack";
import { getShortcodeForFile } from "../../../imagepacks/getShortcodeForFile";
import { getImageSize } from "../../../imagepacks/getImageSize";
import { shrinkImage } from "../../../imagepacks/shrinkImage";
import { fileSize } from "../../../utils/FileUtils";
import { mediaFromMxc } from "../../../customisations/Media";
import {
    IMAGE_PACK_ROOMS_EVENT_TYPE,
    type ImagePackImageContent,
    type ImagePackUsage,
    ROOM_IMAGE_PACK_EVENT_TYPE,
    type RoomImagePackEventContent,
} from "../../../@types/image-packs";
import { _t } from "../../../languageHandler";
import Modal from "../../../Modal";
import QuestionDialog from "../../../components/views/dialogs/QuestionDialog";
import { stripFileMetadataIfEnabled } from "../../../utils/media/stripFileMetadataIfEnabled";

export interface Props {
    /** The room whose packs to list. */
    room: Room;
}

// What the spec allows in a shortcode
const SHORTCODE_REGEX = /^[A-Za-z0-9_-]{1,100}$/;

// The largest file in bytes that can be added to a pack. Still images are scaled down first, so this is mostly
// for animated ones.
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

// The largest content in bytes that a pack can have. Events can't be over 65536 bytes with everything around
// their content, so this leaves some room.
const MAX_PACK_SIZE = 60000;

// Roughly how many bytes an image adds to the content of a pack
const IMAGE_SIZE_ESTIMATE = 200;

/**
 * View model of the list of the emoji and sticker packs that a room defines, and of the changes made to them.
 */
export class ImagePacksViewModel
    extends BaseViewModel<ImagePacksViewSnapshot, Props>
    implements ImagePacksViewModelInterface
{
    private static readonly computeRoomSnapshot = (
        room: Room,
    ): Pick<ImagePacksViewSnapshot, "packs" | "isEncrypted" | "canEdit"> => {
        const thumbnail = (url: string, size: number): string =>
            mediaFromMxc(url, room.client).getThumbnailOfSourceHttp(size, size, "scale") ?? "";

        return {
            // Packs without images are listed too, so that images can be added to them
            packs: getRoomImagePacks(room, true).map((pack) => ({
                id: pack.stateKey,
                name: pack.displayName ?? pack.stateKey,
                avatarSrc: pack.avatarUrl ? thumbnail(pack.avatarUrl, 40) : undefined,
                isEmoji: isPackUsableAs(pack, "emoticon"),
                isStickers: isPackUsableAs(pack, "sticker"),
                attribution: pack.attribution,
                images: pack.images.map((image) => ({ shortcode: image.shortcode, src: thumbnail(image.url, 48) })),
                isEnabledGlobally: pack.isEnabledGlobally,
            })),
            isEncrypted: room.hasEncryptionStateEvent(),
            canEdit: room.currentState.maySendStateEvent(ROOM_IMAGE_PACK_EVENT_TYPE, room.client.getSafeUserId()),
        };
    };

    public constructor(props: Props) {
        super(props, { ...ImagePacksViewModel.computeRoomSnapshot(props.room), isBusy: false });
        this.disposables.trackListener(props.room.currentState, RoomStateEvent.Events, this.onRoomStateEvent);
        this.disposables.trackListener(props.room.client, ClientEvent.AccountData, this.onAccountData);
    }

    private onRoomStateEvent = (...args: unknown[]): void => {
        const [event] = args as [MatrixEvent];
        const type = event.getType();
        if (
            type !== ROOM_IMAGE_PACK_EVENT_TYPE &&
            type !== EventType.RoomEncryption &&
            type !== EventType.RoomPowerLevels
        ) {
            return;
        }
        this.updateRoomSnapshot();
    };

    private onAccountData = (...args: unknown[]): void => {
        const [event] = args as [MatrixEvent];
        if (event.getType() === IMAGE_PACK_ROOMS_EVENT_TYPE) this.updateRoomSnapshot();
    };

    private updateRoomSnapshot(): void {
        this.snapshot.merge(ImagePacksViewModel.computeRoomSnapshot(this.props.room));
    }

    public setEnabledGlobally = (packId: string, enabled: boolean): void => {
        const { room } = this.props;
        void this.save(_t("room_settings|image_packs|error_save"), async () => {
            const content: IContent = room.client.getAccountData(IMAGE_PACK_ROOMS_EVENT_TYPE)?.getContent() ?? {};
            // Any client can write this account data, so anything malformed in it is replaced
            const rooms: Record<string, Record<string, object>> = isObject(content.rooms) ? { ...content.rooms } : {};
            const packs = isObject(rooms[room.roomId]) ? { ...rooms[room.roomId] } : {};
            if (enabled) {
                packs[packId] = {};
            } else {
                delete packs[packId];
            }
            if (Object.keys(packs).length > 0) {
                rooms[room.roomId] = packs;
            } else {
                delete rooms[room.roomId];
            }
            await room.client.setAccountData(IMAGE_PACK_ROOMS_EVENT_TYPE, { ...content, rooms });
        });
    };

    public createPack = (name: string, usage: ImagePacksViewUsage): void => {
        const usages: ImagePackUsage[] = [];
        if (usage.emoji) usages.push("emoticon");
        if (usage.stickers) usages.push("sticker");
        // A pack without a usage can be used as anything
        const pack = { display_name: name, ...(usages.length === 1 ? { usage: usages } : {}) };

        void this.save(_t("room_settings|image_packs|error_save"), () =>
            this.sendPack(this.getNewStateKey(name), { pack, images: {} }),
        );
    };

    public deletePack = (packId: string): void => {
        const name = this.snapshot.current.packs.find((pack) => pack.id === packId)?.name ?? packId;
        void this.save(_t("room_settings|image_packs|error_save"), async () => {
            const { finished } = Modal.createDialog(QuestionDialog, {
                title: _t("room_settings|image_packs|delete_pack_title"),
                description: _t("room_settings|image_packs|delete_pack_description", { pack: name }),
                button: _t("action|delete"),
                danger: true,
            });
            const [confirmed] = await finished;
            // Packs are deleted by sending an empty content
            if (confirmed) await this.sendPack(packId, {});
        });
    };

    public addImages = (packId: string, files: File[]): void => {
        void this.save(_t("room_settings|image_packs|error_upload"), async () => {
            const images = files.filter((file) => file.type.startsWith("image/"));
            if (images.length === 0) throw new Error("None of the files are images");

            // Stop before uploading anything if the pack has no room for the images
            const estimate = contentSize(this.getPackContent(packId)) + images.length * IMAGE_SIZE_ESTIMATE;
            if (estimate > MAX_PACK_SIZE) return _t("room_settings|image_packs|error_pack_full");

            const uploads: File[] = [];
            for (const file of images) {
                const upload = await stripFileMetadataIfEnabled(await shrinkImage(file));
                if (upload.size > MAX_IMAGE_SIZE) {
                    return _t("room_settings|image_packs|error_too_large", {
                        fileName: file.name,
                        limit: fileSize(MAX_IMAGE_SIZE),
                    });
                }
                uploads.push(upload);
            }

            // The images aren't encrypted, even in an encrypted room, as packs can't be either
            const added: ImagePackImageContent[] = [];
            for (const upload of uploads) {
                const size = await getImageSize(upload);
                // The file name would stay on the media, whatever the shortcode becomes
                const { content_uri: url } = await this.props.room.client.uploadContent(upload, {
                    includeFilename: false,
                });
                added.push({ url, info: { ...size, mimetype: upload.type, size: upload.size } });
            }

            // Read the pack after the uploads, to keep any changes made to it in the meantime
            const content = this.getPackContent(packId);
            const packImages = { ...content.images };
            added.forEach((image, i) => {
                packImages[getShortcodeForFile(images[i].name, new Set(Object.keys(packImages)))] = image;
            });
            const newContent = { ...content, images: packImages };
            if (contentSize(newContent) > MAX_PACK_SIZE) return _t("room_settings|image_packs|error_pack_full");
            await this.sendPack(packId, newContent);
        });
    };

    public renameImage = (packId: string, shortcode: string, newShortcode: string): void => {
        void this.save(_t("room_settings|image_packs|error_save"), async () => {
            const content = this.getPackContent(packId);
            if (
                !SHORTCODE_REGEX.test(newShortcode) ||
                !(shortcode in content.images) ||
                newShortcode in content.images
            ) {
                throw new Error(`Can't rename ${shortcode} to ${newShortcode}`);
            }
            const images = Object.fromEntries(
                Object.entries(content.images).map(([key, image]) => [key === shortcode ? newShortcode : key, image]),
            );
            await this.sendPack(packId, { ...content, images });
        });
    };

    public removeImage = (packId: string, shortcode: string): void => {
        void this.save(_t("room_settings|image_packs|error_save"), async () => {
            const content = this.getPackContent(packId);
            const images = { ...content.images };
            delete images[shortcode];
            await this.sendPack(packId, { ...content, images });
        });
    };

    /**
     * Make a change, with the view kept from making others meanwhile. If it fails, the view shows the error message.
     * A change that can't be made for a reason worth telling returns its own error message.
     */
    private async save(errorMessage: string, change: () => Promise<string | void>): Promise<void> {
        this.snapshot.merge({ isBusy: true, error: undefined });
        try {
            const error = await change();
            this.snapshot.merge({ isBusy: false, error: error || undefined });
        } catch (error) {
            logger.error("Failed to change the image packs", error);
            this.snapshot.merge({ isBusy: false, error: errorMessage });
        }
    }

    /**
     * Get the content of a pack as it is in the room's state, with the fields that this client doesn't know about.
     */
    private getPackContent(packId: string): RoomImagePackEventContent {
        const content = this.props.room.currentState.getStateEvents(ROOM_IMAGE_PACK_EVENT_TYPE, packId)?.getContent();
        if (!content || !isObject(content.images)) throw new Error(`No image pack ${packId}`);
        return content as RoomImagePackEventContent;
    }

    private async sendPack(packId: string, content: RoomImagePackEventContent | Record<string, never>): Promise<void> {
        const { room } = this.props;
        await room.client.sendStateEvent(room.roomId, ROOM_IMAGE_PACK_EVENT_TYPE, content, packId);
    }

    /**
     * Get a state key for a new pack: its name in lower case with dashes, numbered if a pack already has it.
     */
    private getNewStateKey(name: string): string {
        const taken = new Set(
            this.props.room.currentState
                .getStateEvents(ROOM_IMAGE_PACK_EVENT_TYPE)
                // The state keys of deleted packs are free to use again
                .filter((event) => isObject(event.getContent().images))
                .map((event) => event.getStateKey()),
        );
        const base =
            name
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-+|-+$/g, "") || "pack";
        let stateKey = base;
        for (let i = 2; taken.has(stateKey); i++) stateKey = `${base}-${i}`;
        return stateKey;
    }
}

/**
 * Get the size in bytes of the content of a pack as it is sent.
 */
function contentSize(content: RoomImagePackEventContent): number {
    return new TextEncoder().encode(JSON.stringify(content)).length;
}

function isObject(value: unknown): value is Record<string, any> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
