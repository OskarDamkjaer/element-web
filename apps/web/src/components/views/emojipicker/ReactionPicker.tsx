/*
Copyright 2024 New Vector Ltd.
Copyright 2020 The Matrix.org Foundation C.I.C.
Copyright 2019 Tulir Asokan <tulir@maunium.net>

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE files in the repository root for full details.
*/

import React from "react";
import type { CustomEmojiCategory } from "@element-hq/web-shared-components";
import { type MatrixEvent, EventType, RelationType, type Relations, RelationsEvent } from "matrix-js-sdk/src/matrix";

import { MatrixClientPeg } from "../../../MatrixClientPeg";
import dis from "../../../dispatcher/dispatcher";
import { Action } from "../../../dispatcher/actions";
import RoomContext from "../../../contexts/RoomContext";
import { type FocusComposerPayload } from "../../../dispatcher/payloads/FocusComposerPayload";
import { EmojiPickerWithRecents } from "../../../emojipicker/EmojiPickerWithRecents";
import SettingsStore from "../../../settings/SettingsStore";
import { getAvailableImagePacks } from "../../../imagepacks/getAvailableImagePacks";
import { isPackUsableAs } from "../../../imagepacks/ImagePack";
import { getEmoticonThumbnailUrl } from "../../../imagepacks/getEmoticonThumbnailUrl";
import { REACTION_SHORTCODE_KEY } from "../../../viewmodels/room/timeline/event-tile/reactions/reactionShortcode";

interface IProps {
    mxEvent: MatrixEvent;
    reactions?: Relations | null | undefined;
    onFinished(): void;
}

interface IState {
    selectedEmojis: Set<string>;
}

class ReactionPicker extends React.Component<IProps, IState> {
    public static contextType = RoomContext;
    declare public context: React.ContextType<typeof RoomContext>;
    // Read once, so that the picker doesn't change while it is open.
    private readonly customCategories = this.getCustomCategories();

    public constructor(props: IProps) {
        super(props);

        this.state = {
            selectedEmojis: new Set(Object.keys(this.getReactions())),
        };
    }

    public componentDidMount(): void {
        this.addListeners();
    }

    public componentDidUpdate(prevProps: IProps): void {
        if (prevProps.reactions !== this.props.reactions) {
            this.addListeners();
            this.onReactionsChange();
        }
    }

    private addListeners(): void {
        if (this.props.reactions) {
            this.props.reactions.on(RelationsEvent.Add, this.onReactionsChange);
            this.props.reactions.on(RelationsEvent.Remove, this.onReactionsChange);
            this.props.reactions.on(RelationsEvent.Redaction, this.onReactionsChange);
        }
    }

    public componentWillUnmount(): void {
        if (this.props.reactions) {
            this.props.reactions.removeListener(RelationsEvent.Add, this.onReactionsChange);
            this.props.reactions.removeListener(RelationsEvent.Remove, this.onReactionsChange);
            this.props.reactions.removeListener(RelationsEvent.Redaction, this.onReactionsChange);
        }
    }

    private getReactions(): Record<string, string> {
        if (!this.props.reactions) {
            return {};
        }
        const userId = MatrixClientPeg.safeGet().getSafeUserId();
        const myAnnotations = this.props.reactions.getAnnotationsBySender()?.[userId] ?? new Set<MatrixEvent>();
        return Object.fromEntries(
            [...myAnnotations]
                .filter((event) => !event.isRedacted())
                .map((event) => [event.getRelation()?.key, event.getId()]),
        );
    }

    /**
     * Get the custom emoticons of the room's image packs, one category per pack.
     * Reacting with one uses its `mxc://` URL as the reaction key.
     */
    private getCustomCategories(): CustomEmojiCategory[] | undefined {
        if (!SettingsStore.getValue("feature_image_packs")) return undefined;
        const client = MatrixClientPeg.safeGet();
        const room = client.getRoom(this.props.mxEvent.getRoomId());
        if (!room) return undefined;

        return getAvailableImagePacks(room)
            .filter((pack) => isPackUsableAs(pack, "emoticon"))
            .map((pack) => ({
                id: `${pack.roomId} ${pack.stateKey}`,
                name: pack.displayName ?? pack.stateKey,
                emojis: pack.images.map((image) => ({
                    key: image.url,
                    shortcode: image.shortcode,
                    src: getEmoticonThumbnailUrl(image.url, client) ?? "",
                    label: image.body,
                })),
            }));
    }

    private onReactionsChange = (): void => {
        this.setState({
            selectedEmojis: new Set(Object.keys(this.getReactions())),
        });
    };

    private onChoose = (reaction: string): boolean => {
        this.componentWillUnmount();
        this.props.onFinished();
        const myReactions = this.getReactions();
        if (myReactions.hasOwnProperty(reaction)) {
            if (this.props.mxEvent.isRedacted() || !this.context.canSelfRedact) return false;

            void MatrixClientPeg.safeGet().redactEvent(this.props.mxEvent.getRoomId()!, myReactions[reaction]);
            dis.dispatch<FocusComposerPayload>({
                action: Action.FocusAComposer,
                context: this.context.timelineRenderingType,
            });
            // Tell the emoji picker not to bump this in the more frequently used list.
            return false;
        } else {
            void MatrixClientPeg.safeGet().sendEvent(this.props.mxEvent.getRoomId()!, EventType.Reaction, {
                "m.relates_to": {
                    rel_type: RelationType.Annotation,
                    event_id: this.props.mxEvent.getId()!,
                    key: reaction,
                },
                ...this.getShortcodeContent(reaction),
            });
            dis.dispatch({ action: "message_sent" });
            dis.dispatch<FocusComposerPayload>({
                action: Action.FocusAComposer,
                context: this.context.timelineRenderingType,
            });
            return true;
        }
    };

    /**
     * Get the shortcode to send with a reaction to a custom emoticon, so that clients can show it as text.
     * MSC4027 isn't in the spec yet, so its unstable name is used.
     */
    private getShortcodeContent(reaction: string): Record<string, string> {
        const emoticon = this.customCategories
            ?.flatMap((category) => category.emojis)
            .find((emoji) => emoji.key === reaction);
        return emoticon ? { [REACTION_SHORTCODE_KEY.unstable!]: emoticon.shortcode } : {};
    }

    private isEmojiDisabled = (unicode: string): boolean => {
        if (!this.getReactions()[unicode]) return false;
        if (this.context.canSelfRedact) return false;

        return true;
    };

    public render(): React.ReactNode {
        return (
            <EmojiPickerWithRecents
                onChoose={this.onChoose}
                isEmojiDisabled={this.isEmojiDisabled}
                onFinished={this.props.onFinished}
                selectedEmojis={this.state.selectedEmojis}
                customCategories={this.customCategories}
            />
        );
    }
}

export default ReactionPicker;
