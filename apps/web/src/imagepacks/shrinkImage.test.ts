/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { shrinkImage } from "./shrinkImage";

describe("shrinkImage", () => {
    const drawImage = vi.fn();
    const close = vi.fn();
    let canvas: HTMLCanvasElement;
    let blob: Blob | null;

    function stubBitmap(width: number, height: number): void {
        vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width, height, close }));
    }

    beforeEach(() => {
        blob = new Blob(["small"], { type: "image/png" });
        const createElement = document.createElement.bind(document);
        vi.spyOn(document, "createElement").mockImplementation((tagName: string) => {
            const element = createElement(tagName);
            if (tagName === "canvas") {
                canvas = element as HTMLCanvasElement;
                canvas.getContext = vi.fn().mockReturnValue({ drawImage });
                canvas.toBlob = (callback) => callback(blob);
            }
            return element;
        });
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        vi.clearAllMocks();
    });

    const png = (content = "a large image"): File => new File([content], "image.png", { type: "image/png" });

    it("scales an image down so that its longest side is 512 pixels", async () => {
        stubBitmap(2048, 1024);

        const result = await shrinkImage(png());

        expect([canvas.width, canvas.height]).toEqual([512, 256]);
        expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 512, 256);
        expect(result).toMatchObject({ name: "image.png", type: "image/png", size: 5 });
        expect(close).toHaveBeenCalled();
    });

    it("keeps an image that is small enough", async () => {
        stubBitmap(512, 300);
        const file = png();

        expect(await shrinkImage(file)).toBe(file);
        expect(drawImage).not.toHaveBeenCalled();
    });

    it("keeps animated images and formats it can't write", async () => {
        stubBitmap(2048, 2048);
        const gif = new File(["GIF89a"], "image.gif", { type: "image/gif" });
        const svg = new File(["<svg/>"], "image.svg", { type: "image/svg+xml" });
        const animatedPng = png("\x89PNG....acTL....");

        expect(await shrinkImage(gif)).toBe(gif);
        expect(await shrinkImage(svg)).toBe(svg);
        expect(await shrinkImage(animatedPng)).toBe(animatedPng);
        expect(drawImage).not.toHaveBeenCalled();
    });

    it("keeps the image when the browser writes another format", async () => {
        stubBitmap(2048, 2048);
        const webp = new File(["image"], "image.webp", { type: "image/webp" });

        expect(await shrinkImage(webp)).toBe(webp);
    });

    it("keeps the image when it can't be read", async () => {
        vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValue(new Error("Not an image")));
        const file = png();

        expect(await shrinkImage(file)).toBe(file);
    });
});
