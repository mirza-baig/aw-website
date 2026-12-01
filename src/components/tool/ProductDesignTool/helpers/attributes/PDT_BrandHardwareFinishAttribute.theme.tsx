// Lib
import { ThemeFile, ThemeName } from 'lib/context/ThemeContext';

type BrandHardwareFinishAttributeThemeType = {
  [key in ThemeName]: BrandHardwareFinishAttributeThemeSubType;
};

export type BrandHardwareFinishAttributeThemeSubType = {
  classes: {
    attributeOption: string;
    optionsList: string;
    optionsListImageWrapper: string;
    disclaimer: string;
    listItem: string;
    listItemImage: string;
    listItemButton: string;
    listItemButtonText: string;
    listItemImageWrapper: string;
    unselected: string;
    selected: string;
  };
};

export const BrandHardwareFinishAttributeTheme = ():
  | ThemeFile
  | BrandHardwareFinishAttributeThemeType => {
  return {
    aw: {
      classes: {
        attributeOption: ` attribute-options attribute-options--tabbed md:mt-[16px] `,
        listItem: ` attribute-options__list-item flex-[0_0_25%] max-w-[25%] mb-[2px] text-center lg:flex-[0_0_15%] lg:max-w-[15%] `,
        listItemButton: ` attribute-options__list-btn w-full text-[18px] leading-[22px] cursor-pointer p-px `,
        listItemButtonSelected: ` selected selected-button border-b-4 border-b-primary p-[1px_6px] `,
        listItemButtonText: ` block p-[4px] text-[16px] text-center normal-case `,
        listItemImageWrapper: ` attribute-options__list-img-wrapper relative inline-block p-[4px] border rounded-[50%] `,
        listItemImage: ` attribute-options__list-img h-[60px] w-[60px] rounded-[50%] `,
        optionsList: ` attribute-options__list flex flex-wrap w-full max-w-full list-style-none mt-[18px] `,
        disclaimer: ` attribute-options__disclaimer pt-[12px] mr-[15px] text-[14px] leading-tight `,
        unselected: ` border-gray hover:border-black `,
        selected: ` border-primary `,
      },
    },
    rba: {
      classes: {},
    },
  };
};
