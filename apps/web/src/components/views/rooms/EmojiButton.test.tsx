/*
Copyright 2026 Viktor Shchelochkov

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

// @vitest-environment happy-dom

import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "test-utils-rtl";
import userEvent from "@testing-library/user-event";

import { EmojiButton } from "./EmojiButton";
import { EmojiPickerWithRecents } from "../../../emojipicker/EmojiPickerWithRecents";

// The picker itself is tested in shared-components; here we check what the button gives it.
vi.mock("../../../emojipicker/EmojiPickerWithRecents", () => ({ EmojiPickerWithRecents: vi.fn(() => null) }));

describe("<EmojiButton />", () => {
    it("tells assistive technologies that it opens the emoji picker, and whether it is open", async () => {
        render(<EmojiButton addEmoji={vi.fn()} />);
        const button = screen.getByRole("button", { name: "Emoji" });
        expect(button).toHaveAttribute("aria-haspopup", "true");
        expect(button).toHaveAttribute("aria-expanded", "false");

        await userEvent.click(button);
        expect(button).toHaveAttribute("aria-expanded", "true");
    });

    it("gives the picker the custom emoji, read when it opens", async () => {
        const addEmoji = vi.fn().mockReturnValue(true);
        const categories = [
            {
                id: "pack",
                name: "Cats",
                emojis: [{ key: "mxc://server/wave", shortcode: "wave", src: "https://server/wave.png" }],
            },
        ];
        const getCustomCategories = vi.fn().mockReturnValue(categories);
        render(<EmojiButton addEmoji={addEmoji} getCustomCategories={getCustomCategories} />);
        expect(getCustomCategories).not.toHaveBeenCalled();

        await userEvent.click(screen.getByRole("button", { name: "Emoji" }));

        const props = vi.mocked(EmojiPickerWithRecents).mock.lastCall![0];
        expect(props.customCategories).toBe(categories);
        expect(props.onChoose).toBe(addEmoji);
    });
});
