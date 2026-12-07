import {
    type ContentMatch,
    Node,
    type NodeType,
    type ResolvedPos,
    type Schema,
} from 'prosemirror-model';
import type {Selection} from 'prosemirror-state';

import {get$Cursor} from './selection';

export const nodeTypeFactory = (nodeName: string) => (schema: Schema) => schema.nodes[nodeName];
export const markTypeFactory = (markName: string) => (schema: Schema) => schema.marks[markName];

export function isSameNodeType(a: Node | NodeType, b: Node | NodeType): boolean {
    const aType: NodeType = a instanceof Node ? a.type : a;
    const bType: NodeType = b instanceof Node ? b.type : b;
    return aType === bType;
}

/** The closest node that can hold `type` here lies inside the closest isolating node. */
export function canInsertNode($pos: ResolvedPos, type: NodeType): boolean {
    // TODO: revisit the implementation.
    for (let depth = $pos.depth; depth >= 0; depth--) {
        const node = $pos.node(depth);
        const index = $pos.index(depth);
        if (node.canReplaceWith(index, index, type)) return true;
        if (node.type.spec.isolating) return false;
    }
    return false;
}

/** Every isolating node around the cursor can contain `block` at some depth of its content. */
export function allowsBlockAtCursor(selection: Selection, block: NodeType): boolean {
    const $cursor = get$Cursor(selection);
    if (!$cursor) return true;

    for (let depth = $cursor.depth; depth > 0; depth--) {
        const scope = $cursor.node(depth).type;
        if (scope.spec.isolating && !canContain(scope.contentMatch, block)) return false;
    }
    return true;
}

function canContain(match: ContentMatch, block: NodeType, seen = new Set<ContentMatch>()): boolean {
    if (seen.has(match)) return false;
    seen.add(match);

    for (let i = 0; i < match.edgeCount; i++) {
        const {type, next} = match.edge(i);
        if (type === block) return true;
        if (canContain(type.contentMatch, block, seen)) return true;
        if (canContain(next, block, seen)) return true;
    }
    return false;
}
