/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import React, { type JSX } from "react";
import { Heading, Text } from "@vector-im/compound-web";

import styles from "./ImagePacksView.module.css";
import { type ViewModel, useViewModel } from "../../../core/viewmodel";
import { Flex } from "../../../core/utils/Flex";
import { useI18n } from "../../../core/i18n/i18nContext";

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
}

export interface ImagePacksViewSnapshot {
    /** The image packs of the room. */
    packs: ImagePacksViewPack[];
    /** Whether the room is encrypted, to warn that the images of its packs aren't. */
    isEncrypted: boolean;
}

/**
 * The view model of {@link ImagePacksView}. The list can't be changed from it, so it has no actions.
 */
export type ImagePacksViewModel = ViewModel<ImagePacksViewSnapshot, object>;

interface ImagePacksViewProps {
    /** The view model of the list. */
    vm: ImagePacksViewModel;
}

/**
 * A list of the emoji and sticker packs of a room, with their images.
 */
export function ImagePacksView({ vm }: Readonly<ImagePacksViewProps>): JSX.Element {
    const { translate: _t } = useI18n();
    const { packs, isEncrypted } = useViewModel(vm);

    return (
        <Flex direction="column" align="stretch" gap="var(--cpd-space-6x)">
            {isEncrypted && (
                <Text size="sm" className={styles.secondary}>
                    {_t("image_packs|not_encrypted")}
                </Text>
            )}
            <Flex direction="column" align="stretch" gap="var(--cpd-space-6x)" as="ul" className={styles.list}>
                {packs.map((pack) => {
                    const usages = [
                        pack.isEmoji && _t("image_packs|usage_emoji"),
                        pack.isStickers && _t("image_packs|usage_stickers"),
                        _t("image_packs|image_count", { count: pack.images.length }),
                    ].filter(Boolean);
                    const avatarSrc = pack.avatarSrc ?? pack.images[0]?.src;
                    return (
                        <Flex as="li" key={pack.id} direction="column" align="stretch" gap="var(--cpd-space-3x)">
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
                            <ul className={styles.images} aria-label={pack.name}>
                                {pack.images.map((image) => (
                                    <li key={image.shortcode} className={styles.image}>
                                        <img src={image.src} alt="" />
                                        <Text size="xs" className={styles.shortcode}>
                                            :{image.shortcode}:
                                        </Text>
                                    </li>
                                ))}
                            </ul>
                        </Flex>
                    );
                })}
            </Flex>
        </Flex>
    );
}
