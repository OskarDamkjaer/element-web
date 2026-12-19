/*
Copyright 2024 New Vector Ltd.
Copyright 2022 The Matrix.org Foundation C.I.C.

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE files in the repository root for full details.
*/

// @vitest-environment happy-dom

import { describe, it, expect } from "vitest";

import { EmojiPart, PlainPart, Type } from "./parts";
import { createPartCreator } from "./__mocks__";
import { getTextlessPartText } from "./render";

describe("editor/parts", () => {
    describe("appendUntilRejected", () => {
        const femaleFacepalmEmoji = "🤦‍♀️";

        it("should not accept emoji strings into type=plain", () => {
            const part = new PlainPart();
            expect(part.appendUntilRejected(femaleFacepalmEmoji, "")).toEqual(femaleFacepalmEmoji);
            expect(part.text).toEqual("");
        });

        it("should accept emoji strings into type=emoji", () => {
            const part = new EmojiPart();
            expect(part.appendUntilRejected(femaleFacepalmEmoji, "")).toBeUndefined();
            expect(part.text).toEqual(femaleFacepalmEmoji);
        });
    });

    it("should not explode on room pills for unknown rooms", () => {
        const pc = createPartCreator();
        const part = pc.roomPill("#room:server");
        expect(() => part.toDOMNode()).not.toThrow();
    });

    describe("emoticon", () => {
        const emoticon = () => createPartCreator().emoticon("wave", "mxc://server/wave", "A waving hand");

        it("has the shortcode in colons as text and can't be edited", () => {
            const part = emoticon();
            expect(part.type).toBe(Type.Emoticon);
            expect(part.text).toBe(":wave:");
            expect(part.canEdit).toBe(false);
            expect(part.appendUntilRejected("x", "")).toBe("x");
            expect(part.text).toBe(":wave:");
        });

        it("renders a non-editable image holding its text in an attribute", () => {
            const node = emoticon().toDOMNode() as HTMLElement;
            expect(node.nodeName).toBe("IMG");
            expect(node.className).toBe("mx_EmoticonPart");
            expect(node.getAttribute("contenteditable")).toBe("false");
            // nothing inside it, so the browser can't put the caret within the part
            expect(node.childNodes).toHaveLength(0);
            expect(getTextlessPartText(node)).toBe(":wave:");
            expect(node.title).toBe(":wave:");
            expect(node.getAttribute("alt")).toBe("A waving hand");
            expect(node.getAttribute("src")).toMatch(
                /^https:\/\/server\/_matrix\/.*\/thumbnail\/server\/wave\?.*height=32/,
            );
        });

        it("updates a node of another emoticon", () => {
            const node = emoticon().toDOMNode() as HTMLElement;
            const other = createPartCreator().emoticon("smile", "mxc://server/smile", ":smile:");
            expect(other.canUpdateDOMNode(node)).toBe(true);
            other.updateDOMNode(node);
            expect(node.title).toBe(":smile:");
            expect(getTextlessPartText(node)).toBe(":smile:");
            expect(node.getAttribute("alt")).toBe(":smile:");
            expect(node.getAttribute("src")).toContain("/server/smile");
        });

        it("doesn't update the node of another part", () => {
            const node = new PlainPart("text").toDOMNode() as HTMLElement;
            expect(emoticon().canUpdateDOMNode(node)).toBe(false);
        });

        it("can be serialized and deserialized", () => {
            const pc = createPartCreator();
            const serialized = emoticon().serialize();
            expect(serialized).toEqual({
                type: Type.Emoticon,
                text: ":wave:",
                shortcode: "wave",
                url: "mxc://server/wave",
                alt: "A waving hand",
            });
            expect(pc.deserializePart(serialized)).toEqual(emoticon());
        });

        it("isn't deserialized without a URL", () => {
            const pc = createPartCreator();
            expect(pc.deserializePart({ ...emoticon().serialize(), url: "" })).toBeUndefined();
        });
    });
});
