import type {Action, ExtensionAuto} from '../../../core';

import {DeflistNode, DeflistSpecs, type DeflistSpecsOptions} from './DeflistSpecs';
import {splitDeflist, wrapToDeflist} from './commands';
import {dlAction} from './const';

export {DeflistNode, defListType, defTermType, defDescType} from './DeflistSpecs';

export type DeflistOptions = DeflistSpecsOptions & {};

export const Deflist: ExtensionAuto<DeflistOptions> = (builder, opts) => {
    builder.use(DeflistSpecs, opts);

    builder.addKeymap(() => ({Enter: splitDeflist}));

    builder.addAction(dlAction, () => {
        return {
            node: DeflistNode.List,
            isEnable: wrapToDeflist,
            run: wrapToDeflist,
        };
    });
};

declare global {
    namespace WysiwygEditor {
        interface Actions {
            [dlAction]: Action;
        }
    }
}
