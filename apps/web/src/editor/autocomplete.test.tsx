/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

// @vitest-environment happy-dom

import { describe, expect, it, vi } from "vitest";
import React from "react";

import AutocompleteWrapperModel from "./autocomplete";
import { createPartCreator } from "./__mocks__";
import { type ICompletion } from "../autocomplete/Autocompleter";

describe("AutocompleteWrapperModel", () => {
    function confirm(completion: Partial<ICompletion>): ReturnType<typeof vi.fn> {
        const updateCallback = vi.fn();
        const model = new AutocompleteWrapperModel(updateCallback, () => null, vi.fn(), createPartCreator());
        model.onComponentConfirm({
            completion: "",
            component: <span />,
            range: { start: 0, end: 4 },
            ...completion,
        });
        return updateCallback;
    }

    it("inserts a custom emoticon as an emoticon part", () => {
        const updateCallback = confirm({
            type: "emoticon",
            completion: ":wave:",
            emoticon: { shortcode: "wave", url: "mxc://server/wave", body: "A waving hand" },
        });

        const [{ replaceParts, close, range }] = updateCallback.mock.calls[0];
        expect(close).toBe(true);
        expect(range).toEqual({ start: 0, end: 4 });
        expect(replaceParts.map((part: { serialize(): unknown }) => part.serialize())).toEqual([
            { type: "emoticon", text: ":wave:", shortcode: "wave", url: "mxc://server/wave", alt: "A waving hand" },
        ]);
    });

    it("uses the shortcode as the alt text of an emoticon without a description", () => {
        const updateCallback = confirm({
            type: "emoticon",
            completion: ":wave:",
            emoticon: { shortcode: "wave", url: "mxc://server/wave" },
        });
        expect(updateCallback.mock.calls[0][0].replaceParts[0].alt).toBe("wave");
    });

    it("inserts the text of an emoticon completion without an image", () => {
        const updateCallback = confirm({ type: "emoticon", completion: ":wave:" });
        const [part] = updateCallback.mock.calls[0][0].replaceParts;
        expect(part.type).toBe("plain");
        expect(part.text).toBe(":wave:");
    });
});
