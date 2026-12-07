import type {Node, NodeSpec} from 'prosemirror-model';
import {EditorState, TextSelection, type Transaction} from 'prosemirror-state';
import {EditorView} from 'prosemirror-view';
import {describe, expect, it, vi} from 'vitest';

import {type ExtensionAuto, ExtensionsManager} from '../core';
import {bindActions} from '../core/utils/actions';
import {Math} from '../extensions/additional/Math';
import {Mermaid} from '../extensions/additional/Mermaid';
import {QuoteLink} from '../extensions/additional/QuoteLink';
import {YfmHtmlBlock} from '../extensions/additional/YfmHtmlBlock';
import {ReactRenderStorage} from '../modules/react-renderer';
import {DirectiveSyntaxContext} from '../utils/directive';

import {BundlePreset} from './wysiwyg-preset';

const restrictedNodes: Record<string, NodeSpec> = {
    box: {group: 'block', content: 'line+', isolating: true, toDOM: () => ['div', 0]},
    line: {content: 'text*', marks: '', toDOM: () => ['p', 0]},
    note: {
        group: 'block',
        content: 'paragraph+',
        isolating: true,
        marks: 'strong',
        toDOM: () => ['div', 0],
    },
    title: {group: 'block', content: 'text*', isolating: true, marks: '', toDOM: () => ['h2', 0]},
};

const Restricted: ExtensionAuto = (builder) => {
    for (const [name, spec] of Object.entries(restrictedNodes)) {
        builder
            .addNodeSpec(name, () => spec)
            .addMarkdownTokenParserSpec(name, () => ({name, type: 'block'}))
            .addNodeSerializerSpec(name, () => () => {});
    }
};

const {schema, plugins, rawActions} = new ExtensionsManager({
    extensions: (builder) =>
        builder
            .use(BundlePreset, {
                preset: 'full',
                reactRenderer: new ReactRenderStorage(),
                directiveSyntax: new DirectiveSyntaxContext(undefined),
                searchPanel: false,
            })
            .use(Math, {loadRuntimeScript: () => {}})
            .use(Mermaid, {loadRuntimeScript: () => {}})
            .use(YfmHtmlBlock, {})
            .use(QuoteLink)
            .use(Restricted),
}).build();

const enabledActions = (container: string, textblock: string) => {
    const {nodes} = schema;
    const doc = nodes.doc.create(null, [
        nodes[container].create(null, nodes[textblock].create(null, schema.text('ab'))),
    ]);
    const view = new EditorView(document.createElement('div'), {
        state: EditorState.create({doc, plugins, selection: TextSelection.create(doc, 3)}),
    });
    const actions = bindActions(rawActions)(view);
    const enabled = Object.keys(actions).filter((name) => actions[name].isEnable());
    view.destroy();
    return enabled;
};

const runAction = (
    doc: Node,
    name: string,
    attrs: Record<string, unknown> = {},
    from = 2,
    to = from,
) => {
    const state = EditorState.create({
        doc,
        plugins,
        selection: TextSelection.create(doc, from, to),
    });
    const view = new EditorView(document.createElement('div'), {state});
    const transactions: Transaction[] = [];
    vi.spyOn(view, 'dispatch').mockImplementation((tr) => transactions.push(tr));
    const action = bindActions(rawActions)(view)[name];
    const enabled = action.isEnable();
    action.run(attrs);
    view.destroy();
    return {enabled, doc: transactions.reduce((next, tr) => next.apply(tr), state).doc};
};

const {nodes, marks} = schema;
const href = 'https://example.com';

const documentActions = [
    'addEmptyDefaultTextblockToStartOfDocument',
    'addEmptyDefaultTextblockToEndOfDocument',
];

describe('BundlePreset actions', () => {
    it('should disable the actions whose node or mark the schema does not allow at the cursor', () => {
        expect(enabledActions('box', 'line')).toEqual(documentActions);
    });

    it('should remove a mark inside a node that lists other marks', () => {
        const doc = nodes.doc.create(
            null,
            nodes.note.create(
                null,
                nodes.paragraph.create(null, schema.text('ab', [marks.em.create()])),
            ),
        );
        const {enabled, doc: result} = runAction(doc, 'italic', {}, 2, 4);
        expect(enabled).toBe(true);
        expect(result.toString()).toBe('doc(note(paragraph("ab")))');
    });

    it.each(['createYfmTable', 'link', 'addLink'])(
        'should neither enable nor run %s in a node without children and marks',
        (name) => {
            const doc = nodes.doc.create(null, nodes.title.create(null, schema.text('ab')));
            expect(runAction(doc, name, {href, text: 'LINK'})).toEqual({enabled: false, doc});
        },
    );

    it('should split a paragraph with a table', () => {
        const doc = nodes.doc.create(null, nodes.paragraph.create(null, schema.text('ab')));
        const {enabled, doc: result} = runAction(doc, 'createYfmTable');
        expect(enabled).toBe(true);
        expect(result.toString()).toBe(
            'doc(paragraph("a"), yfm_table(yfm_tbody(yfm_tr(yfm_td(paragraph), yfm_td(paragraph)), yfm_tr(yfm_td(paragraph), yfm_td(paragraph)))), paragraph("b"))',
        );
    });

    it('should insert a link with its text into a paragraph', () => {
        const doc = nodes.doc.create(null, nodes.paragraph.create(null, schema.text('ab')));
        const {enabled, doc: result} = runAction(doc, 'link', {href, text: 'LINK'});
        expect(enabled).toBe(true);
        expect(result.toString()).toBe('doc(paragraph("a", link("LINK"), "b"))');
        expect(result.nodeAt(2)?.marks[0].attrs.href).toBe(href);
    });

    it('should link the paragraph text of a selection from the end of a code block', () => {
        const doc = nodes.doc.create(null, [
            nodes.code_block.create(null, schema.text('xy')),
            nodes.paragraph.create(null, schema.text('abc')),
        ]);
        const {enabled, doc: result} = runAction(doc, 'link', {href}, 3, 8);
        expect(enabled).toBe(true);
        expect(result.toString()).toBe('doc(code_block("xy"), paragraph(link("abc")))');
    });
});
