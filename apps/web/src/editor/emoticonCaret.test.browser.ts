/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";

// Where the browser puts the caret depends on real layout, so these tests need a real browser.
import "../test/setupBrowserProcess";
import "../../res/css/views/rooms/_BasicMessageComposer.pcss";
import EditorModel from "./model";
import { EmoticonPart, PartCreator } from "./parts";
import { renderModel } from "./render";
import { setSelection } from "./caret";
import { getCaretOffsetAndText, skipCaretNodeBeforeDeleting } from "./dom";

const IMAGE =
    "data:image/svg+xml," +
    encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20"/></svg>',
    );

/**
 * Set up an editor holding two emoticons, wired to its model like BasicMessageComposer.
 */
async function renderTwoEmoticons(): Promise<{ editor: HTMLDivElement; text: () => string }> {
    // just what the part creator needs for plain text
    const client = { getRoom: () => null } as unknown as ConstructorParameters<typeof PartCreator>[1];
    const room = { roomId: "!room:server", client } as unknown as ConstructorParameters<typeof PartCreator>[0];
    const pc = new PartCreator(room, client);

    const composer = document.createElement("div");
    composer.className = "mx_BasicMessageComposer";
    const editor = document.createElement("div");
    editor.className = "mx_BasicMessageComposer_input";
    editor.contentEditable = "true";
    editor.style.width = "300px";
    composer.append(editor);
    document.body.append(composer);

    const parts = [
        new EmoticonPart("a", "mxc://server/a", "a", IMAGE),
        new EmoticonPart("b", "mxc://server/b", "b", IMAGE),
    ];
    const model: EditorModel = new EditorModel(parts, pc, (caret) => {
        renderModel(editor, model);
        if (caret) setSelection(editor, model, caret);
    });
    renderModel(editor, model);
    editor.addEventListener("keydown", (event) => {
        if (event.key === "Backspace" || event.key === "Delete") {
            skipCaretNodeBeforeDeleting(document.getSelection()!, event.key === "Backspace");
        }
    });
    editor.addEventListener("input", (event) => {
        const { caret, text } = getCaretOffsetAndText(editor, document.getSelection()!);
        void model.update(text, event.inputType, caret);
    });
    await Promise.all([...editor.querySelectorAll("img")].map((img) => img.decode()));

    return { editor, text: () => model.parts.map((part) => part.text).join("") };
}

describe("custom emoticons in the composer", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("lets the user type after clicking to the right of the emoticons", async () => {
        const { editor, text } = await renderTwoEmoticons();
        await userEvent.click(editor, { position: { x: 200, y: 10 } });
        await userEvent.keyboard("k");
        expect(text()).toBe(":a::b:k");
    });

    it("deletes an emoticon with a single key press", async () => {
        const { editor, text } = await renderTwoEmoticons();
        editor.focus();
        await userEvent.keyboard("{Control>}{End}{/Control}{Backspace}");
        expect(text()).toBe(":a:");
        await userEvent.keyboard("{Control>}{Home}{/Control}{Delete}");
        expect(text()).toBe("");
    });
});
