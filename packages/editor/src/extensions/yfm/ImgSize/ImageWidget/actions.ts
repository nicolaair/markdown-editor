import type {ActionSpec, ExtensionDeps} from '../../../../core';
import {canInsertNode} from '../../../../utils/schema';
import {imageType} from '../../../markdown/Image';

import {type ImageWidgetDescriptorOpts, addWidget} from './widget';

export const addImageWidget: (
    deps: ExtensionDeps,
    opts: ImageWidgetDescriptorOpts,
) => ActionSpec = (deps, opts) => ({
    isEnable: (state) =>
        state.selection.empty && canInsertNode(state.selection.$from, imageType(state.schema)),
    run(state, dispatch) {
        if (!state.selection.empty) return;

        dispatch(addWidget(state.tr, deps, opts));
    },
});
