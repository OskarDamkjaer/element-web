/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import React, { type ChangeEvent, type FocusEvent, type JSX, type KeyboardEvent, useId, useRef, useState } from "react";
import {
    Button,
    CheckboxInput,
    Form,
    Heading,
    IconButton,
    InlineField,
    Label,
    SettingsToggleInput,
    Text,
} from "@vector-im/compound-web";
import { DeleteIcon } from "@vector-im/compound-design-tokens/assets/web/icons";

import styles from "./ImagePacksView.module.css";
import { type ViewModel, useViewModel } from "../../../core/viewmodel";
import { Flex } from "../../../core/utils/Flex";
import { useI18n } from "../../../core/i18n/i18nContext";

// What the spec allows in a shortcode
const SHORTCODE_PATTERN = "[A-Za-z0-9_\\-]{1,100}";
const SHORTCODE_REGEX = new RegExp(`^${SHORTCODE_PATTERN}$`);

/**
 * An image of an image pack, as shown in the list.
 */
export interface ImagePacksViewImage {
    /** The shortcode of the image, without colons. */
    shortcode: string;
    /** The URL of the image. */
    src: string;
}

/**
 * An image pack, as shown in the list.
 */
export interface ImagePacksViewPack {
    /** An ID for the pack, unique in the list. */
    id: string;
    /** The name of the pack. */
    name: string;
    /** The URL of the pack's avatar. Its first image is shown if it has none. */
    avatarSrc?: string;
    /** Whether the images can be used as emoji. */
    isEmoji: boolean;
    /** Whether the images can be used as stickers. */
    isStickers: boolean;
    /** Who made the images, for crediting them. */
    attribution?: string;
    /** The images of the pack. */
    images: ImagePacksViewImage[];
    /** Whether the user uses the pack in all their rooms. */
    isEnabledGlobally: boolean;
}

export interface ImagePacksViewSnapshot {
    /** The image packs of the room. */
    packs: ImagePacksViewPack[];
    /** Whether the room is encrypted, to warn that the images of its packs aren't. */
    isEncrypted: boolean;
    /** Whether the user can create, change and delete the packs of the room. */
    canEdit: boolean;
    /** Whether a change is being saved. The packs can't be changed meanwhile. */
    isBusy: boolean;
    /** What went wrong with the last change, if anything did. */
    error?: string;
}

/**
 * What the images of a new pack can be used as.
 */
export interface ImagePacksViewUsage {
    /** Whether the images can be used as emoji. */
    emoji: boolean;
    /** Whether the images can be used as stickers. */
    stickers: boolean;
}

export interface ImagePacksViewActions {
    /** Use a pack in all the user's rooms, or only in its own. */
    setEnabledGlobally: (packId: string, enabled: boolean) => void;
    /** Create an empty pack. */
    createPack: (name: string, usage: ImagePacksViewUsage) => void;
    /** Delete a pack and its images. */
    deletePack: (packId: string) => void;
    /** Upload images and add them to a pack. */
    addImages: (packId: string, files: File[]) => void;
    /** Change the shortcode of an image. */
    renameImage: (packId: string, shortcode: string, newShortcode: string) => void;
    /** Remove an image from a pack. */
    removeImage: (packId: string, shortcode: string) => void;
}

/**
 * The view model of {@link ImagePacksView}.
 */
export type ImagePacksViewModel = ViewModel<ImagePacksViewSnapshot, ImagePacksViewActions>;

interface ImagePacksViewProps {
    /** The view model of the list. */
    vm: ImagePacksViewModel;
}

/**
 * A list of the emoji and sticker packs of a room, with their images. Those who can change the packs can also
 * create and delete them, and add, rename and remove their images.
 */
export function ImagePacksView({ vm }: Readonly<ImagePacksViewProps>): JSX.Element {
    const { translate: _t } = useI18n();
    const { packs, isEncrypted, canEdit, error } = useViewModel(vm);

    return (
        <Flex direction="column" align="stretch" gap="var(--cpd-space-6x)">
            {isEncrypted && (
                <Text size="sm" className={styles.secondary}>
                    {_t("image_packs|not_encrypted")}
                </Text>
            )}
            {error && (
                <Text size="sm" role="alert" className={styles.error}>
                    {error}
                </Text>
            )}
            {packs.length === 0 && <Text className={styles.secondary}>{_t("image_packs|no_packs")}</Text>}
            <Flex direction="column" align="stretch" gap="var(--cpd-space-6x)" as="ul" className={styles.list}>
                {packs.map((pack) => (
                    <Pack key={pack.id} pack={pack} vm={vm} />
                ))}
            </Flex>
            {canEdit && <NewPackForm vm={vm} />}
        </Flex>
    );
}

/**
 * A pack of the list, with its images.
 */
function Pack({ pack, vm }: Readonly<{ pack: ImagePacksViewPack; vm: ImagePacksViewModel }>): JSX.Element {
    const { translate: _t } = useI18n();
    const { canEdit, isBusy } = useViewModel(vm);
    const fileInput = useRef<HTMLInputElement>(null);

    const usages = [
        pack.isEmoji && _t("image_packs|usage_emoji"),
        pack.isStickers && _t("image_packs|usage_stickers"),
        _t("image_packs|image_count", { count: pack.images.length }),
    ].filter(Boolean);
    const avatarSrc = pack.avatarSrc ?? pack.images[0]?.src;

    const onFilesChosen = (event: ChangeEvent<HTMLInputElement>): void => {
        const files = [...(event.target.files ?? [])];
        if (files.length > 0) vm.addImages(pack.id, files);
        // Let the same files be chosen again
        event.target.value = "";
    };

    return (
        <Flex as="li" direction="column" align="stretch" gap="var(--cpd-space-3x)">
            <Flex gap="var(--cpd-space-3x)" align="center">
                {avatarSrc && <img className={styles.avatar} src={avatarSrc} alt="" />}
                <Flex direction="column">
                    <Heading as="h3" size="sm" weight="semibold" className={styles.name}>
                        {pack.name}
                    </Heading>
                    <Text size="sm" className={styles.secondary}>
                        {usages.join(" · ")}
                    </Text>
                </Flex>
            </Flex>
            {pack.attribution && (
                <Text size="sm" className={styles.secondary}>
                    {pack.attribution}
                </Text>
            )}
            <Form.Root onSubmit={(event) => event.preventDefault()}>
                <SettingsToggleInput
                    name={`global-${pack.id}`}
                    label={_t("image_packs|use_in_all_rooms")}
                    checked={pack.isEnabledGlobally}
                    disabled={isBusy}
                    onChange={(event) => vm.setEnabledGlobally(pack.id, event.target.checked)}
                />
            </Form.Root>
            <ul className={styles.images} aria-label={pack.name}>
                {pack.images.map((image) => (
                    <li key={image.shortcode} className={styles.image}>
                        <img src={image.src} alt="" />
                        {canEdit ? (
                            <EditableImage pack={pack} image={image} vm={vm} />
                        ) : (
                            <Text size="xs" className={styles.shortcode}>
                                :{image.shortcode}:
                            </Text>
                        )}
                    </li>
                ))}
            </ul>
            {canEdit && (
                <Flex gap="var(--cpd-space-3x)">
                    <input
                        ref={fileInput}
                        type="file"
                        accept="image/*"
                        multiple
                        hidden
                        aria-label={_t("image_packs|add_images_to", { pack: pack.name })}
                        onChange={onFilesChosen}
                    />
                    <Button kind="secondary" size="md" disabled={isBusy} onClick={() => fileInput.current?.click()}>
                        {_t("image_packs|add_images")}
                    </Button>
                    <Button
                        kind="tertiary"
                        size="md"
                        destructive
                        disabled={isBusy}
                        onClick={() => vm.deletePack(pack.id)}
                    >
                        {_t("image_packs|delete_pack")}
                    </Button>
                </Flex>
            )}
        </Flex>
    );
}

/**
 * The shortcode of an image as a field to rename it with, and a button to remove the image.
 */
function EditableImage({
    pack,
    image,
    vm,
}: Readonly<{ pack: ImagePacksViewPack; image: ImagePacksViewImage; vm: ImagePacksViewModel }>): JSX.Element {
    const { translate: _t } = useI18n();
    const { isBusy } = useViewModel(vm);
    const { shortcode } = image;

    const rename = (event: FocusEvent<HTMLInputElement>): void => {
        const newShortcode = event.target.value;
        if (newShortcode === shortcode) return;
        const isTaken = pack.images.some((other) => other.shortcode === newShortcode);
        if (!SHORTCODE_REGEX.test(newShortcode) || isTaken) {
            // Go back to the shortcode the image has
            event.target.value = shortcode;
            return;
        }
        vm.renameImage(pack.id, shortcode, newShortcode);
    };

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
        if (event.key === "Enter") {
            event.currentTarget.blur();
        } else if (event.key === "Escape") {
            event.currentTarget.value = shortcode;
            event.currentTarget.blur();
            // Keep the settings open
            event.stopPropagation();
        }
    };

    return (
        <>
            <input
                className={styles.shortcodeInput}
                type="text"
                defaultValue={shortcode}
                pattern={SHORTCODE_PATTERN}
                maxLength={100}
                disabled={isBusy}
                aria-label={_t("image_packs|shortcode_of", { shortcode })}
                onBlur={rename}
                onKeyDown={onKeyDown}
            />
            <IconButton
                className={styles.remove}
                size="24px"
                destructive
                disabled={isBusy}
                tooltip={_t("image_packs|remove_image", { shortcode })}
                onClick={() => vm.removeImage(pack.id, shortcode)}
            >
                <DeleteIcon />
            </IconButton>
        </>
    );
}

/**
 * A form to create a pack with.
 */
function NewPackForm({ vm }: Readonly<{ vm: ImagePacksViewModel }>): JSX.Element {
    const { translate: _t } = useI18n();
    const { isBusy } = useViewModel(vm);
    const [name, setName] = useState("");
    const [emoji, setEmoji] = useState(true);
    const [stickers, setStickers] = useState(true);
    const emojiId = useId();
    const stickersId = useId();

    const canCreate = name.trim() !== "" && (emoji || stickers) && !isBusy;

    return (
        <Form.Root
            className={styles.newPack}
            onSubmit={(event) => {
                event.preventDefault();
                if (!canCreate) return;
                vm.createPack(name.trim(), { emoji, stickers });
                setName("");
            }}
        >
            <Heading as="h3" size="sm" weight="semibold" className={styles.name}>
                {_t("image_packs|new_pack")}
            </Heading>
            <Form.Field name="packName">
                <Form.Label>{_t("image_packs|pack_name")}</Form.Label>
                <Form.TextControl value={name} onChange={(event) => setName(event.target.value)} />
            </Form.Field>
            <InlineField
                name="emoji"
                control={
                    <CheckboxInput id={emojiId} checked={emoji} onChange={(event) => setEmoji(event.target.checked)} />
                }
            >
                <Label htmlFor={emojiId}>{_t("image_packs|usage_emoji")}</Label>
            </InlineField>
            <InlineField
                name="stickers"
                control={
                    <CheckboxInput
                        id={stickersId}
                        checked={stickers}
                        onChange={(event) => setStickers(event.target.checked)}
                    />
                }
            >
                <Label htmlFor={stickersId}>{_t("image_packs|usage_stickers")}</Label>
            </InlineField>
            <Button type="submit" kind="primary" size="md" disabled={!canCreate} className={styles.create}>
                {_t("image_packs|create_pack")}
            </Button>
        </Form.Root>
    );
}
