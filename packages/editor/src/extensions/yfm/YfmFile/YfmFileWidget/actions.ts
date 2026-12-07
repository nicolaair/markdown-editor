import type {ActionSpec, ExtensionDeps} from '../../../../core';
import {canInsertNode} from '../../../../utils/schema';
import type {FileUploadHandler} from '../../../../utils/upload';
import {fileType} from '../YfmFileSpecs';

import {addWidget} from './widget';

export const addFileWidget: (deps: ExtensionDeps, uploadFiles?: FileUploadHandler) => ActionSpec = (
    deps,
    uploadFiles,
) => ({
    isEnable: (state) =>
        state.selection.empty && canInsertNode(state.selection.$from, fileType(state.schema)),
    run(state, dispatch) {
        if (!state.selection.empty) return;

        dispatch(addWidget(state.tr, deps, uploadFiles));
    },
});
