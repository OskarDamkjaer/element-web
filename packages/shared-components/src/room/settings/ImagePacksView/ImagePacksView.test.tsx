/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import { fireEvent, render, screen, within } from "@test-utils";
import userEvent from "@testing-library/user-event";
import React from "react";
import { describe, expect, it, vi } from "vitest";

import { Default, Editable, EditableWithError, Empty, Encrypted } from "./ImagePacksView.stories";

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

    it("turns a pack on and off in all rooms", async () => {
        const setEnabledGlobally = vi.fn();
        render(<Default.Component setEnabledGlobally={setEnabledGlobally} />);

        const [colours, greys] = screen.getAllByRole("switch", { name: "Use in all my rooms" });
        expect(colours).toBeChecked();
        expect(greys).not.toBeChecked();

        await userEvent.click(greys);
        expect(setEnabledGlobally).toHaveBeenCalledWith("greys", true);
        await userEvent.click(colours);
        expect(setEnabledGlobally).toHaveBeenCalledWith("colours", false);
    });

    it("offers no changes to those who can't change the packs", () => {
        render(<Default.Component />);
        expect(screen.queryByRole("button", { name: "Add images" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Delete pack" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Create pack" })).not.toBeInTheDocument();
        expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    });

    describe("for those who can change the packs", () => {
        it("adds the chosen images to a pack", async () => {
            const addImages = vi.fn();
            render(<Editable.Component addImages={addImages} />);

            const file = new File(["image"], "party.png", { type: "image/png" });
            await userEvent.upload(screen.getByLabelText("Add images to Greys"), file);

            expect(addImages).toHaveBeenCalledWith("greys", [file]);
        });

        it("deletes a pack", async () => {
            const deletePack = vi.fn();
            render(<Editable.Component deletePack={deletePack} />);
            await userEvent.click(screen.getAllByRole("button", { name: "Delete pack" })[0]);
            expect(deletePack).toHaveBeenCalledWith("colours");
        });

        it("removes an image", async () => {
            const removeImage = vi.fn();
            render(<Editable.Component removeImage={removeImage} />);
            await userEvent.click(screen.getByRole("button", { name: "Remove :teal:" }));
            expect(removeImage).toHaveBeenCalledWith("colours", "teal");
        });

        it("renames an image when leaving its shortcode", async () => {
            const renameImage = vi.fn();
            render(<Editable.Component renameImage={renameImage} />);

            const input = screen.getByRole("textbox", { name: "Shortcode of :red:" });
            await userEvent.clear(input);
            await userEvent.type(input, "crimson{Enter}");

            expect(renameImage).toHaveBeenCalledWith("colours", "red", "crimson");
        });

        it.each([
            ["isn't allowed by the spec", "not a shortcode"],
            ["is taken by another image of the pack", "blue"],
            ["is empty", ""],
        ])("keeps the shortcode of an image when the new one %s", (_, newShortcode) => {
            const renameImage = vi.fn();
            render(<Editable.Component renameImage={renameImage} />);

            const input = screen.getByRole("textbox", { name: "Shortcode of :red:" });
            fireEvent.change(input, { target: { value: newShortcode } });
            fireEvent.blur(input);

            expect(renameImage).not.toHaveBeenCalled();
            expect(input).toHaveValue("red");
        });

        it("goes back to the shortcode of an image on Escape", async () => {
            const renameImage = vi.fn();
            render(<Editable.Component renameImage={renameImage} />);

            const input = screen.getByRole("textbox", { name: "Shortcode of :red:" });
            await userEvent.type(input, "dish{Escape}");

            expect(renameImage).not.toHaveBeenCalled();
            expect(input).toHaveValue("red");
        });

        it("creates a pack with a name and what it is used as", async () => {
            const createPack = vi.fn();
            render(<Empty.Component createPack={createPack} />);
            expect(screen.getByText("This room has no emoji or stickers yet.")).toBeInTheDocument();

            const create = screen.getByRole("button", { name: "Create pack" });
            expect(create).toBeDisabled();

            await userEvent.type(screen.getByRole("textbox", { name: "Name" }), " Cats ");
            await userEvent.click(screen.getByRole("checkbox", { name: "Stickers" }));
            await userEvent.click(create);

            expect(createPack).toHaveBeenCalledWith("Cats", { emoji: true, stickers: false });
            expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("");
        });

        it("doesn't create a pack that can't be used as anything", async () => {
            render(<Empty.Component />);
            await userEvent.type(screen.getByRole("textbox", { name: "Name" }), "Cats");
            await userEvent.click(screen.getByRole("checkbox", { name: "Emoji" }));
            await userEvent.click(screen.getByRole("checkbox", { name: "Stickers" }));
            expect(screen.getByRole("button", { name: "Create pack" })).toBeDisabled();
        });

        it("doesn't allow changes while one is being saved", () => {
            render(<Editable.Component isBusy />);
            for (const button of screen.getAllByRole("button")) expect(button).toBeDisabled();
            for (const input of screen.getAllByRole("textbox", { name: /Shortcode of/ })) expect(input).toBeDisabled();
        });

        it("shows what went wrong", () => {
            render(<EditableWithError.Component />);
            expect(screen.getByRole("alert")).toHaveTextContent("The images couldn't be uploaded.");
        });
    });
});
