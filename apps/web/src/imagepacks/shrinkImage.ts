/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import { logger } from "matrix-js-sdk/src/logger";

import { isAnimatedImage } from "./isAnimatedImage";

// The longest side in pixels of an image added to a pack: what the spec asks of stickers
const MAX_SIDE = 512;

// The formats that the browser can write as well as read
const RESIZABLE_TYPES = ["image/png", "image/jpeg", "image/webp"];

/**
 * Scale down an image added to a pack, if it is larger than a sticker needs to be.
 * Animated images are left alone, as the browser can only write still ones.
 *
 * @param file - The image file.
 * @returns A smaller image in the same format, or the file itself if it is small enough or can't be scaled down.
 */
export async function shrinkImage(file: File): Promise<File> {
    if (!RESIZABLE_TYPES.includes(file.type)) return file;

    try {
        if (await isAnimatedImage(file)) return file;

        const bitmap = await createImageBitmap(file);
        try {
            const scale = MAX_SIDE / Math.max(bitmap.width, bitmap.height);
            if (scale >= 1) return file;

            const canvas = document.createElement("canvas");
            canvas.width = Math.round(bitmap.width * scale);
            canvas.height = Math.round(bitmap.height * scale);
            const context = canvas.getContext("2d")!;
            context.imageSmoothingQuality = "high";
            context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

            const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, file.type, 0.9));
            // A browser that can't write the format gives a PNG or nothing: keep the file then
            if (blob?.type !== file.type) return file;
            return new File([blob], file.name, { type: file.type });
        } finally {
            bitmap.close();
        }
    } catch (error) {
        logger.warn("Failed to scale down an image for an image pack", error);
        return file;
    }
}
