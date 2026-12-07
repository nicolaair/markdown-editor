import type {NodeSpec} from 'prosemirror-model';
import {EditorState, TextSelection} from 'prosemirror-state';
import {EditorView} from 'prosemirror-view';
import {describe, expect, it} from 'vitest';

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

const createView = (container: string, textblock: string) => {
    const {nodes} = schema;
    const doc = nodes.doc.create(null, [
        nodes[container].create(null, nodes[textblock].create(null, schema.text('ab'))),
    ]);
    return new EditorView(document.createElement('div'), {
        state: EditorState.create({doc, plugins, selection: TextSelection.create(doc, 3)}),
    });
};

const enabledActions = (container: string, textblock: string) => {
    const view = createView(container, textblock);
    const actions = bindActions(rawActions)(view);
    const enabled = Object.keys(actions).filter((name) => actions[name].isEnable());
    view.destroy();
    return enabled;
};

const documentActions = [
    'addEmptyDefaultTextblockToStartOfDocument',
    'addEmptyDefaultTextblockToEndOfDocument',
];

describe('BundlePreset actions', () => {
    it('should disable the actions whose node or mark the schema does not allow at the cursor', () => {
        expect(enabledActions('box', 'line')).toEqual(documentActions);
    });

    it('should enable only the marks of the closest node that lists marks', () => {
        expect(enabledActions('note', 'paragraph')).toEqual([
            ...documentActions,
            'toParagraph',
            'bold',
            'addImageWidget',
            'addImage',
            'video',
            'addFile',
            'openEmojiSuggest',
            'addMathInline',
        ]);
    });

    it.each(['quote', 'quoteLink'])(
        'should keep the document when %s cannot wrap the selection',
        (name) => {
            const view = createView('note', 'paragraph');
            const {doc} = view.state;
            rawActions[name].run(view.state, view.dispatch, view);
            expect(view.state.doc.eq(doc)).toBe(true);
            view.destroy();
        },
    );
});
