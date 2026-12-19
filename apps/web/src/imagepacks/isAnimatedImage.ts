/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

// How much of the start of a file to look for animation markers in. They come before the image data.
const HEADER_LENGTH = 4096;

/**
 * Whether an image file is animated, as far as the start of the file tells. GIFs always count as animated.
 *
 * @param file - The image file.
 * @returns True for a GIF, an animated PNG or an animated WebP.
 */
export async function isAnimatedImage(file: File): Promise<boolean> {
    if (file.type === "image/gif") return true;
    if (file.type !== "image/png" && file.type !== "image/webp") return false;

    const bytes = new Uint8Array(await file.slice(0, HEADER_LENGTH).arrayBuffer());
    const header = String.fromCharCode(...bytes);
    // Animated PNGs have an `acTL` chunk, animated WebPs an `ANIM` chunk
    return header.includes(file.type === "image/png" ? "acTL" : "ANIM");
}
