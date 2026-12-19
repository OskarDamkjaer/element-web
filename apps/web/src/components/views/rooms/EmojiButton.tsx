/*
Copyright 2024 New Vector Ltd.
Copyright 2022 The Matrix.org Foundation C.I.C.

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE files in the repository root for full details.
*/

import classNames from "classnames";
import React, { type JSX, useContext, useMemo } from "react";
import type { CustomEmojiCategory } from "@element-hq/web-shared-components";
import { ReactionIcon } from "@vector-im/compound-design-tokens/assets/web/icons";

import { _t } from "../../../languageHandler";
import ContextMenu, { aboveLeftOf, type MenuProps, useContextMenu } from "../../structures/ContextMenu";
import { CollapsibleButton, OverflowMenuContext } from "./CollapsibleButton";
import { EmojiPickerWithRecents } from "../../../emojipicker/EmojiPickerWithRecents";

interface IEmojiButtonProps {
    /**
     * Called with the chosen emoji: a unicode emoji, or the key of a custom emoji.
     */
    addEmoji: (emoji: string) => boolean;
    /**
     * Gets the categories of custom emoji to offer, such as the emoticons of image packs. Called when the picker opens.
     */
    getCustomCategories?: () => CustomEmojiCategory[] | undefined;
    menuPosition?: MenuProps;
    className?: string;
}

export function EmojiButton({
    addEmoji,
    getCustomCategories,
    menuPosition,
    className,
}: IEmojiButtonProps): JSX.Element {
    const overflowMenuCloser = useContext(OverflowMenuContext);
    const [menuDisplayed, button, openMenu, closeMenu] = useContextMenu();
    // Read when the picker opens, so that it doesn't change while it is open.
    const customCategories = useMemo(
        () => (menuDisplayed ? getCustomCategories?.() : undefined),
        [menuDisplayed, getCustomCategories],
    );

    let contextMenu: React.ReactElement | null = null;
    if (menuDisplayed && button.current) {
        const position = menuPosition ?? aboveLeftOf(button.current.getBoundingClientRect());
        const onFinished = (): void => {
            closeMenu();
            overflowMenuCloser?.();
        };

        contextMenu = (
            <ContextMenu {...position} onFinished={onFinished} managed={false} focusLock>
                <EmojiPickerWithRecents
                    onChoose={addEmoji}
                    onFinished={onFinished}
                    customCategories={customCategories}
                />
            </ContextMenu>
        );
    }

    const computedClassName = classNames("mx_EmojiButton", className, {
        mx_EmojiButton_highlight: menuDisplayed,
    });

    // TODO: replace ContextMenuTooltipButton with a unified representation of
    // the header buttons and the right panel buttons
    return (
        <>
            <CollapsibleButton
                className={computedClassName}
                onClick={openMenu}
                title={_t("common|emoji")}
                inputRef={button}
                aria-haspopup={true}
                aria-expanded={menuDisplayed}
            >
                <ReactionIcon />
            </CollapsibleButton>

            {contextMenu}
        </>
    );
}
