/*
Copyright 2026 Oskar Damkjær

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

// @vitest-environment happy-dom

import { afterEach, describe, it, expect } from "vitest";

import EditorModel from "./model";
import { CARET_NODE_CHAR, isCaretNode, renderModel } from "./render";
import { getCaretOffsetAndText, skipCaretNodeBeforeDeleting } from "./dom";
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

    describe("skipCaretNodeBeforeDeleting", () => {
        it("moves the caret before the placeholder character when deleting backwards", () => {
            const editor = renderEmoticons();
            const caretNode = editor.firstChild!.childNodes[2];
            expect(isCaretNode(caretNode)).toBe(true);

            const selection = select(caretNode.firstChild!, 1);
            skipCaretNodeBeforeDeleting(selection, true);
            expect(selection.focusNode).toBe(caretNode.firstChild);
            expect(selection.focusOffset).toBe(0);
        });

        it("moves the caret after the placeholder character when deleting forwards", () => {
            const editor = renderEmoticons();
            const caretNode = editor.firstChild!.childNodes[2];

            const selection = select(caretNode.firstChild!, 0);
            skipCaretNodeBeforeDeleting(selection, false);
            expect(selection.focusNode).toBe(caretNode.firstChild);
            expect(selection.focusOffset).toBe(CARET_NODE_CHAR.length);
        });

        it("moves the caret into a caret node next to it in the line", () => {
            const editor = renderEmoticons();
            const line = editor.firstChild!;
            const caretNode = line.childNodes[2];

            // between the caret node and the second emoticon
            const selection = select(line, 3);
            skipCaretNodeBeforeDeleting(selection, true);
            expect(selection.focusNode).toBe(caretNode.firstChild);
            expect(selection.focusOffset).toBe(0);

            // between the first emoticon and the caret node
            select(line, 2);
            skipCaretNodeBeforeDeleting(selection, false);
            expect(selection.focusNode).toBe(caretNode.firstChild);
            expect(selection.focusOffset).toBe(CARET_NODE_CHAR.length);
        });

        it("leaves the caret alone when no caret node would be deleted", () => {
            const editor = renderEmoticons();
            const line = editor.firstChild!;
            const text = line.firstChild!;

            // deleting the emoticon after the caret node, or a character of the text
            const caretNode = line.childNodes[2];
            let selection = select(caretNode.firstChild!, 1);
            skipCaretNodeBeforeDeleting(selection, false);
            expect(selection.focusOffset).toBe(1);

            selection = select(text, 2);
            skipCaretNodeBeforeDeleting(selection, true);
            expect(selection.focusNode).toBe(text);
            expect(selection.focusOffset).toBe(2);
        });
    });
});
