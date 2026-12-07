import type {EditorState, Transaction} from 'prosemirror-state';
import type {EditorView} from 'prosemirror-view';

export type CommandWithAttrs<T = Record<string, string>> = (
    state: EditorState,
    dispatch?: (tr: Transaction) => void,
    view?: EditorView,
    attrs?: T,
) => boolean;

export interface ActionSpec {
    /** Name of the node the action inserts. The action is disabled where the schema does not accept the node. */
    node?: string;
    /** Name of the mark the action applies. The action is disabled where the schema does not accept the mark. */
    mark?: string;
    /** Name of the node the action wraps the selection in. The action is disabled where the selection cannot be wrapped in it. */
    wrap?: string;
    /** @default () => false */
    isActive?(state: EditorState): boolean;
    isEnable(
        state: EditorState,
        dispatch: undefined,
        view: EditorView,
        attrs?: Record<string, unknown>,
    ): boolean;
    run(
        state: EditorState,
        dispatch: EditorView['dispatch'],
        view: EditorView,
        attrs?: Record<string, unknown>,
    ): void; // same as prosemirror command
    /** @default () => {} */
    meta?(state: EditorState): any;
}

export interface Action<A extends {} | unknown = unknown, M = unknown> {
    isActive: () => boolean;
    isEnable: (args?: Record<string, unknown>) => boolean;
    run: A extends {} ? (arg: A) => void : () => void;
    meta: () => M;
}

export interface ActionStorage {
    actions: WysiwygEditor.Actions;
    action<T extends keyof WysiwygEditor.Actions>(actionName: T): WysiwygEditor.Actions[T];
}
