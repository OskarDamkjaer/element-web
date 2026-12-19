/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import preview from "../../../../.storybook/preview";
import React, { type JSX } from "react";

import { ImagePacksView, type ImagePacksViewSnapshot } from "./ImagePacksView";
import { useMockedViewModel } from "../../../core/viewmodel";
import { withViewDocs } from "../../../../.storybook/withViewDocs";

/** A simple coloured image to stand in for an image of a pack. */
const image = (colour: string): string =>
    `data:image/svg+xml,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="${colour}"/></svg>`,
    )}`;

const ImagePacksViewWrapperImpl = (snapshot: ImagePacksViewSnapshot): JSX.Element => {
    const vm = useMockedViewModel(snapshot, {});
    return <ImagePacksView vm={vm} />;
};
const ImagePacksViewWrapper = withViewDocs(ImagePacksViewWrapperImpl, ImagePacksView);

const meta = preview.meta({
    title: "Room/Settings/ImagePacksView",
    component: ImagePacksViewWrapper,
    tags: ["autodocs"],
    args: {
        isEncrypted: false,
        packs: [
            {
                id: "colours",
                name: "Colours",
                isEmoji: true,
                isStickers: false,
                attribution: "Painted by the storybook",
                images: ["red", "orange", "gold", "green", "teal", "blue"].map((colour) => ({
                    shortcode: colour,
                    src: image(colour),
                })),
            },
            {
                id: "greys",
                name: "Greys",
                avatarSrc: image("grey"),
                isEmoji: true,
                isStickers: true,
                images: [{ shortcode: "a_very_long_shortcode_for_a_grey_circle", src: image("silver") }],
            },
        ],
    },
});

export const Default = meta.story({});

export const Encrypted = meta.story({
    args: { isEncrypted: true },
});
