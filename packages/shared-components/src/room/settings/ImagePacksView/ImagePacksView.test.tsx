/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import { render, screen, within } from "@test-utils";
import React from "react";
import { describe, expect, it } from "vitest";

import { Default, Encrypted } from "./ImagePacksView.stories";

describe("ImagePacksView", () => {
    it("lists the packs with their usage, attribution and images", () => {
        render(<Default.Component />);

        const [colours, greys] = screen.getAllByRole("heading", { level: 3 });
        expect(colours).toHaveTextContent("Colours");
        expect(greys).toHaveTextContent("Greys");
        expect(screen.getByText("Emoji · 6 images")).toBeInTheDocument();
        expect(screen.getByText("Emoji · Stickers · 1 image")).toBeInTheDocument();
        expect(screen.getByText("Painted by the storybook")).toBeInTheDocument();

        const images = within(screen.getByRole("list", { name: "Colours" })).getAllByRole("listitem");
        expect(images.map((item) => item.textContent)).toEqual([
            ":red:",
            ":orange:",
            ":gold:",
            ":green:",
            ":teal:",
            ":blue:",
        ]);
        expect(screen.queryByText(/aren't encrypted/)).not.toBeInTheDocument();
    });

    it("warns that the images aren't encrypted in an encrypted room", () => {
        render(<Encrypted.Component />);
        expect(screen.getByText(/aren't encrypted/)).toBeInTheDocument();
    });
});
