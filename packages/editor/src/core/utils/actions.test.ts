import {Schema} from 'prosemirror-model';
import {EditorState, TextSelection} from 'prosemirror-state';
import {schema} from 'prosemirror-test-builder';
import {EditorView} from 'prosemirror-view';
import {describe, expect, it, vi} from 'vitest';

import {bindActions} from './actions';

describe('bindActions', () => {
    it('should bind actions', () => {
        const view = new EditorView(null, {
            state: EditorState.create({schema}),
        });

        const action1 = 'action1';
        const action2 = 'action2';

        const isActive1 = vi.fn((_a1) => false);
        const isEnable1 = vi.fn((_a1) => true);
        const run1 = vi.fn((_a1, _a2, _a3, _a4) => {});

        const actions = bindActions<string>({
            [action1]: {
                isActive: isActive1,
                isEnable: isEnable1,
                run: run1,
            },
            [action2]: {
                isActive: vi.fn((_a1) => true),
                isEnable: vi.fn((_a1) => false),
                run: vi.fn((_a1, _a2, _a3, _a4) => {}),
            },
        })(view);

        expect(action1 in actions).toBe(true);
        expect(action2 in actions).toBe(true);

        expect(actions[action1].isActive()).toBe(false);
        expect(actions[action1].isEnable()).toBe(true);

        expect(run1.mock.calls.length).toBe(0);
        expect(isActive1.mock.calls.length).toBe(1);
        expect(isEnable1.mock.calls.length).toBe(1);
        expect(isActive1.mock.calls[0][0] instanceof EditorState).toBe(true);
        expect(isEnable1.mock.calls[0][0] instanceof EditorState).toBe(true);

        actions.action1.run(
            // @ts-expect-error
            'test',
        );
        expect(run1.mock.calls.length).toBe(1);
        expect(run1.mock.calls[0][0] instanceof EditorState).toBe(true);
        expect(typeof run1.mock.calls[0][1] === 'function').toBe(true);
        expect(run1.mock.calls[0][2] instanceof EditorView).toBe(true);
        expect(run1.mock.calls[0][3]).toBe('test');
    });

    it.each([
        ['paragraph', {node: 'rule'}, true],
        ['line', {node: 'rule'}, false],
        ['paragraph', {mark: 'strong'}, true],
        ['line', {mark: 'strong'}, false],
        ['paragraph', {wrap: 'quote'}, true],
        ['line', {wrap: 'quote'}, false],
    ])('should check the schema in %s for %o before the spec', (textblock, fields, expected) => {
        const isEnable = vi.fn(() => true);
        const {isEnable: isActionEnabled} = bindActions({
            action: {...fields, isEnable, run: () => {}},
        })(viewWithCursorIn(textblock)).action;

        expect(isActionEnabled()).toBe(expected);
        expect(isEnable).toHaveBeenCalledTimes(expected ? 1 : 0);
    });
});

const restrictedSchema = new Schema({
    nodes: {
        doc: {content: 'block+'},
        paragraph: {group: 'block', content: 'text*', toDOM: () => ['p', 0]},
        rule: {group: 'block', toDOM: () => ['hr']},
        quote: {group: 'block', content: 'block+', toDOM: () => ['blockquote', 0]},
        box: {
            group: 'block',
            content: 'line+',
            isolating: true,
            marks: '',
            toDOM: () => ['div', 0],
        },
        line: {content: 'text*', toDOM: () => ['p', 0]},
        text: {},
    },
    marks: {strong: {toDOM: () => ['strong', 0]}},
});

function viewWithCursorIn(textblock: string) {
    const {nodes} = restrictedSchema;
    const doc = nodes.doc.create(null, [
        textblock === 'line'
            ? nodes.box.create(null, nodes.line.create(null, restrictedSchema.text('a')))
            : nodes.paragraph.create(null, restrictedSchema.text('a')),
    ]);
    const selection = TextSelection.create(doc, textblock === 'line' ? 2 : 1);
    return new EditorView(null, {state: EditorState.create({doc, selection})});
}
