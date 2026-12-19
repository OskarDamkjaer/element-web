/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

// @vitest-environment happy-dom

import { afterEach, describe, it, expect } from "vitest";

import EditorModel from "./model";
import { renderModel } from "./render";
import { getCaretOffsetAndText } from "./dom";
import { createPartCreator } from "./__mocks__";
import { type Part } from "./parts";

/** Render two emoticons with text before them: `hi `, emoticon, caret node, emoticon, caret node. */
function renderEmoticons(): HTMLDivElement {
    const pc = createPartCreator();
    const parts: Part[] = [
        pc.plain("hi "),
        pc.emoticon("a", "mxc://server/a", "a"),
        pc.emoticon("b", "mxc://server/b", "b"),
    ];
    const editor = document.createElement("div");
    document.body.append(editor);
    renderModel(editor, new EditorModel(parts, pc));
    return editor;
}

function select(node: Node, offset: number): Selection {
    const selection = document.getSelection()!;
    selection.collapse(node, offset);
    return selection;
}

describe("editor/dom", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    describe("getCaretOffsetAndText", () => {
        it("reads the text of emoticons from the images", () => {
            const editor = renderEmoticons();
            const line = editor.firstChild!;
            const { text } = getCaretOffsetAndText(editor, select(line, 0));
            expect(text).toBe("hi :a::b:");
        });

        it("puts a caret before or after an emoticon image at the edge of the emoticon", () => {
            const editor = renderEmoticons();
            const line = editor.firstChild!;
            const imgA = line.childNodes[1];

            expect(getCaretOffsetAndText(editor, select(line, 1)).caret.offset).toBe(3);
            expect(getCaretOffsetAndText(editor, select(line, 2)).caret.offset).toBe(6);
            expect(getCaretOffsetAndText(editor, select(line, 4)).caret.offset).toBe(9);
            // the selection can also point at the image itself
            expect(getCaretOffsetAndText(editor, select(imgA, 0)).caret.offset).toBe(3);
        });
    });
});
