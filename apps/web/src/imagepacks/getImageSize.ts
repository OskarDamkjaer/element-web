/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

/**
 * Get the size of an image file in pixels, for the metadata of an image added to a pack.
 *
 * @param file - The image file.
 * @returns Its width and height, or undefined if the browser can't read the image.
 */
export async function getImageSize(file: File): Promise<{ w: number; h: number } | undefined> {
    const url = URL.createObjectURL(file);
    try {
        const img = new Image();
        img.src = url;
        await img.decode();
        return { w: img.naturalWidth, h: img.naturalHeight };
    } catch {
        return undefined;
    } finally {
        URL.revokeObjectURL(url);
    }
}
