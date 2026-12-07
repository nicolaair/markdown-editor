import type {ActionSpec, ExtensionDeps} from '../../../../core';
import {imageNodeName} from '../../../markdown/Image';

import {type ImageWidgetDescriptorOpts, addWidget} from './widget';

export const addImageWidget: (
    deps: ExtensionDeps,
    opts: ImageWidgetDescriptorOpts,
) => ActionSpec = (deps, opts) => ({
    node: imageNodeName,
    isEnable: (state) => state.selection.empty,
    run(state, dispatch) {
        if (!state.selection.empty) return;

        dispatch(addWidget(state.tr, deps, opts));
    },
});
