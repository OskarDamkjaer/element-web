/*
Copyright 2024 New Vector Ltd.
Copyright 2019, 2020 The Matrix.org Foundation C.I.C.
Copyright 2019 New Vector Ltd

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE files in the repository root for full details.
*/

import { encode } from "html-entities";
import escapeHtml from "escape-html";

import Markdown from "../Markdown";
import { makeGenericPermalink } from "../utils/permalinks/Permalinks";
import type EditorModel from "./model";
import SettingsStore from "../settings/SettingsStore";
import SdkConfig from "../SdkConfig";
import { type Part, Type } from "./parts";

type EmoticonPart = Extract<Part, { type: Type.Emoticon }>;

// Custom emoticons are written as placeholders until the HTML is built: the markdown parser would escape their
// HTML, or treat a line starting with one as an HTML block. It passes private use characters through unchanged.
const EMOTICON_PLACEHOLDER_REGEX = /\uE000(\d+)\uE001/;

function emoticonPlaceholder(index: number): string {
    return `\uE000${index}\uE001`;
}

/**
 * Turn an editor model into markdown. Custom emoticons are written as placeholders that
 * {@link htmlSerializeIfNeeded} replaces with images.
 */
export function mdSerialize(model: EditorModel): string {
    let emoticonIndex = 0;
    return model.parts.reduce((html, part) => {
        switch (part.type) {
            case Type.Newline:
                return html + "\n";
            case Type.Emoticon:
                return html + emoticonPlaceholder(emoticonIndex++);
            case Type.Plain:
            case Type.Emoji:
            case Type.Command:
            case Type.PillCandidate:
            case Type.AtRoomPill:
                return html + part.text;
            case Type.RoomPill: {
                const url = makeGenericPermalink(part.resourceId, true);
                // Escape square brackets and backslashes
                // Here we use the resourceId for compatibility with non-rich text clients
                // See https://github.com/vector-im/element-web/issues/16660
                const title = part.resourceId.replace(/[[\\\]]/g, (c) => "\\" + c);
                return html + `[${title}](${url})`;
            }
            case Type.UserPill: {
                const url = makeGenericPermalink(part.resourceId, true);
                // Escape square brackets and backslashes; convert newlines to HTML
                const title = part.text.replace(/[[\\\]]/g, (c) => "\\" + c).replace(/\n/g, "<br>");
                return html + `[${title}](${url})`;
            }
        }
    }, "");
}

interface ISerializeOpts {
    forceHTML?: boolean;
    useMarkdown?: boolean;
}

export function htmlSerializeIfNeeded(
    model: EditorModel,
    { forceHTML = false, useMarkdown = true }: ISerializeOpts = {},
): string | undefined {
    const emoticons = model.parts.filter((part): part is EmoticonPart => part.type === Type.Emoticon);
    if (!emoticons.length) {
        if (!useMarkdown) {
            return escapeHtml(textSerialize(model)).replace(/\n/g, "<br/>");
        }
        return htmlSerializeFromMdIfNeeded(mdSerialize(model), { forceHTML });
    }

    let html: string | undefined;
    if (useMarkdown) {
        html = htmlSerializeFromMdIfNeeded(mdSerialize(model), { forceHTML: true });
    } else {
        let emoticonIndex = 0;
        const text = model.parts
            .map((part) =>
                part.type === Type.Emoticon ? emoticonPlaceholder(emoticonIndex++) : textSerializePart(part),
            )
            .join("");
        html = escapeHtml(text).replace(/\n/g, "<br/>");
    }
    return html && replaceEmoticonPlaceholders(html, emoticons);
}

/**
 * Replace the emoticon placeholders of some HTML with `<img data-mx-emoticon>` images. In code, where an image
 * can't be shown, they are replaced with their shortcode in colons instead.
 *
 * @param html - The HTML with placeholders.
 * @param emoticons - The emoticon parts, in the order of their placeholders.
 * @returns The HTML with the emoticons.
 */
function replaceEmoticonPlaceholders(html: string, emoticons: EmoticonPart[]): string {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    const textNodes: Text[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        textNodes.push(node as Text);
    }

    for (const textNode of textNodes) {
        // Splitting on a regex with a capture group alternates the text around the placeholders and their indexes.
        const pieces = textNode.data.split(EMOTICON_PLACEHOLDER_REGEX);
        if (pieces.length === 1) continue;

        const inCode = !!textNode.parentElement?.closest("code, pre");
        textNode.replaceWith(
            ...pieces.map((piece, i) => {
                if (i % 2 === 0) return piece;
                const emoticon = emoticons[Number(piece)];
                if (!emoticon) return emoticonPlaceholder(Number(piece));
                return inCode ? emoticon.text : createEmoticonImage(doc, emoticon);
            }),
        );
    }
    return doc.body.innerHTML;
}

function createEmoticonImage(doc: Document, emoticon: EmoticonPart): HTMLImageElement {
    const img = doc.createElement("img");
    img.setAttribute("data-mx-emoticon", "");
    img.setAttribute("src", emoticon.url);
    img.setAttribute("alt", emoticon.alt);
    img.setAttribute("title", emoticon.shortcode);
    img.setAttribute("height", "32");
    return img;
}

export function htmlSerializeFromMdIfNeeded(md: string, { forceHTML = false } = {}): string | undefined {
    // copy of raw input to remove unwanted math later
    const orig = md;

    if (SettingsStore.getValue("feature_latex_maths")) {
        const patternNames = ["tex", "latex"] as const;
        const patternTypes = ["display", "inline"] as const;
        const patternDefaults = {
            tex: {
                // detect math with tex delimiters, inline: $...$, display $$...$$
                // preferably use negative lookbehinds, not supported in all major browsers:
                // const displayPattern = "^(?<!\\\\)\\$\\$(?![ \\t])(([^$]|\\\\\\$)+?)\\$\\$$";
                // const inlinePattern = "(?:^|\\s)(?<!\\\\)\\$(?!\\s)(([^$]|\\\\\\$)+?)(?<!\\\\|\\s)\\$";

                // conditions for display math detection $$...$$:
                // - pattern starts and ends on a new line
                // - left delimiter ($$) is not escaped by backslash
                display: "(^)\\$\\$(([^$]|\\\\\\$)+?)\\$\\$$",

                // conditions for inline math detection $...$:
                // - pattern starts at beginning of line, follows whitespace character or punctuation
                // - pattern is on a single line
                // - left and right delimiters ($) are not escaped by backslashes
                // - left delimiter is not followed by whitespace character
                // - right delimiter is not prefixed with whitespace character
                inline: "(^|\\s|[.,!?:;])(?!\\\\)\\$(?!\\s)(([^$\\n]|\\\\\\$)*([^\\\\\\s\\$]|\\\\\\$)(?:\\\\\\$)?)\\$",
            },
            latex: {
                // detect math with latex delimiters, inline: \(...\), display \[...\]

                // conditions for display math detection \[...\]:
                // - pattern starts and ends on a new line
                // - pattern is not empty
                display: "(^)\\\\\\[(?!\\\\\\])(.*?)\\\\\\]$",

                // conditions for inline math detection \(...\):
                // - pattern starts at beginning of line or is not prefixed with backslash
                // - pattern is not empty
                inline: "(^|[^\\\\])\\\\\\((?!\\\\\\))(.*?)\\\\\\)",
            },
        };

        patternNames.forEach(function (patternName) {
            patternTypes.forEach(function (patternType) {
                // get the regex replace pattern from config or use the default
                const pattern =
                    SdkConfig.get("latex_maths_delims")?.[patternType]?.["pattern"]?.[patternName] ||
                    patternDefaults[patternName][patternType];

                md = md.replace(RegExp(pattern, "gms"), function (m, p1, p2) {
                    const p2e = encode(p2);
                    switch (patternType) {
                        case "display":
                            return `${p1}<div data-mx-maths="${p2e}">\n\n</div>\n\n`;
                        case "inline":
                            return `${p1}<span data-mx-maths="${p2e}"></span>`;
                    }
                });
            });
        });

        // make sure div tags always start on a new line, otherwise it will confuse the markdown parser
        md = md.replace(/(.)<div/g, function (m, p1) {
            return `${p1}\n<div`;
        });
    }

    const parser = new Markdown(md);
    if (!parser.isPlainText() || forceHTML) {
        // feed Markdown output to HTML parser
        const phtml = new DOMParser().parseFromString(parser.toHTML(), "text/html");

        if (SettingsStore.getValue("feature_latex_maths")) {
            // original Markdown without LaTeX replacements
            const parserOrig = new Markdown(orig);
            const phtmlOrig = new DOMParser().parseFromString(parserOrig.toHTML(), "text/html");

            // since maths delimiters are handled before Markdown,
            // code blocks could contain mangled content.
            // replace code blocks with original content
            [...phtmlOrig.getElementsByTagName("code")].forEach((e, i) => {
                phtml.getElementsByTagName("code").item(i)!.textContent = e.textContent;
            });

            // add fallback output for latex math, which should not be interpreted as markdown
            [...phtml.querySelectorAll("div, span")].forEach((e, i) => {
                const tex = e.getAttribute("data-mx-maths");
                if (tex) {
                    e.innerHTML = `<code>${tex}</code>`;
                }
            });
        }
        return phtml.body.innerHTML;
    }
    // ensure removal of escape backslashes in non-Markdown messages
    if (md.indexOf("\\") > -1) {
        return parser.toPlaintext();
    }
}

export function textSerialize(model: EditorModel): string {
    return model.parts.map(textSerializePart).join("");
}

function textSerializePart(part: Part): string {
    switch (part.type) {
        case Type.Newline:
            return "\n";
        case Type.Plain:
        case Type.Emoji:
        case Type.Command:
        case Type.PillCandidate:
        case Type.AtRoomPill:
        case Type.Emoticon:
            return part.text;
        case Type.RoomPill:
            // Here we use the resourceId for compatibility with non-rich text clients
            // See https://github.com/vector-im/element-web/issues/16660
            return part.resourceId;
        case Type.UserPill:
            return part.text;
    }
}

export function containsEmote(model: EditorModel): boolean {
    const hasCommand = startsWith(model, "/me ", false);
    const hasArgument = model.parts[0]?.text?.length > 4 || model.parts.length > 1;
    return hasCommand && hasArgument;
}

export function startsWith(model: EditorModel, prefix: string, caseSensitive = true): boolean {
    const firstPart = model.parts[0];
    // part type will be "plain" while editing,
    // and "command" while composing a message.
    let text = firstPart?.text || "";
    if (!caseSensitive) {
        prefix = prefix.toLowerCase();
        text = text.toLowerCase();
    }

    return firstPart && (firstPart.type === Type.Plain || firstPart.type === Type.Command) && text.startsWith(prefix);
}

export function stripEmoteCommand(model: EditorModel): EditorModel {
    // trim "/me "
    return stripPrefix(model, "/me ");
}

export function stripPrefix(model: EditorModel, prefix: string): EditorModel {
    model = model.clone();
    model.removeText({ index: 0, offset: 0 }, prefix.length);
    return model;
}

export function unescapeMessage(model: EditorModel): EditorModel {
    const { parts } = model;
    if (parts.length) {
        const firstPart = parts[0];
        // only unescape \/ to / at start of editor
        if (firstPart.type === Type.Plain && firstPart.text.startsWith("\\/")) {
            model = model.clone();
            model.removeText({ index: 0, offset: 0 }, 1);
        }
    }
    return model;
}
