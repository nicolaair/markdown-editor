import type {MarkType, NodeType, ResolvedPos} from 'prosemirror-model';
import type {EditorState, Selection} from 'prosemirror-state';
import {findWrapping} from 'prosemirror-transform';
import type {EditorView} from 'prosemirror-view';

import type {Action, ActionSpec} from '../types/actions';

export function bindActions<Keys extends string = string>(rawActions: Record<Keys, ActionSpec>) {
    return function (view: EditorView): Record<Keys, Action<Record<string, unknown>>> {
        return Object.entries<ActionSpec>(rawActions).reduce(
            (acc, [key, spec]) => {
                acc[key as Keys] = {
                    isActive: () => spec.isActive?.(view.state) ?? false,
                    isEnable: (arg) =>
                        fitsSchema(spec, view.state) &&
                        spec.isEnable(view.state, undefined, view, arg),
                    run: (arg) => spec.run(view.state, view.dispatch, view, arg),
                    meta: () => spec.meta?.(view.state),
                };

                return acc;
            },
            {} as Record<Keys, Action<Record<string, unknown>>>,
        );
    };
}

function fitsSchema({node, mark, wrap}: ActionSpec, state: EditorState): boolean {
    const {nodes, marks} = state.schema;
    return (
        (!node || canInsertNode(state.selection.$from, nodes[node])) &&
        (!mark || isMarkAllowed(state.selection, marks[mark])) &&
        (!wrap || canWrap(state.selection, nodes[wrap]))
    );
}

/** A node between the position and the closest isolating node can hold the node. */
function canInsertNode($pos: ResolvedPos, type: NodeType): boolean {
    for (let depth = $pos.depth; depth >= 0; depth--) {
        const node = $pos.node(depth);
        const index = $pos.index(depth);
        if (node.canReplaceWith(index, index, type)) return true;
        if (node.type.spec.isolating) return false;
    }
    return false;
}

/** The closest node with `marks` in its spec decides, so a container limits the marks of its text. */
function isMarkAllowed({ranges}: Selection, type: MarkType): boolean {
    return ranges.every(({$from, $to}) => allowsMarkAt($from, type) && allowsMarkAt($to, type));
}

function allowsMarkAt($pos: ResolvedPos, type: MarkType): boolean {
    for (let depth = $pos.depth; depth >= 0; depth--) {
        const nodeType = $pos.node(depth).type;
        if (nodeType.spec.marks !== undefined) return nodeType.allowsMarkType(type);
    }
    return true;
}

function canWrap({$from, $to}: Selection, type: NodeType): boolean {
    const range = $from.blockRange($to);
    return Boolean(range && findWrapping(range, type));
}
