// Global
import { useTheme } from 'src/lib/context/ThemeContext';
// Components
import { AttributeRendererProps } from 'src/lib/renoworks';

import { BrandHardwareAttributeViewModel } from '../js/designtool';
import {
  BrandHardwareAttributeTheme,
  BrandHardwareAttributeThemeSubType,
} from './BrandHardwareAttribute.theme';

const BrandHardwareAttribute = ({
  props,
  onUpdateOption,
}: AttributeRendererProps<BrandHardwareAttributeViewModel>) => {
  const { themeData } = useTheme(BrandHardwareAttributeTheme());
  const theme = (themeData as BrandHardwareAttributeThemeSubType).classes;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const optionClicked = (option: any, collection?: any[]) => {
    onUpdateOption?.(option, collection);
  };

  return (
    <div className={theme.attributeOption}>
      <ul className={theme.optionsList}>
        {props.options.map(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (option: any) => {
            return (
              <li
                className={
                  props.description.toLowerCase() === 'brand collections'
                    ? theme.brandCollectionOptionsListItem
                    : theme.optionsListItem
                }
                key={option.id}
              >
                <button
                  className={theme.optionsListButton}
                  onClick={() => optionClicked(option, props.options)}
                >
                  {option.image && (
                    <span
                      className={`${theme.optionsListImageWrapper} ${
                        option.isSelected || option.isClicked ? theme.selected : theme.unselected
                      }`}
                    >
                      <div style={{ background: '#' + option.colorRgb }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          className={theme.optionsListImage}
                          src={option.image}
                          alt={option.title}
                          width={props.description.toLowerCase() === 'brand collections' ? 300 : 96}
                          height={
                            props.description.toLowerCase() === 'brand collections' ? 300 : 166
                          }
                        ></img>
                      </div>
                    </span>
                  )}
                  {props.description.toLowerCase() !== 'brand collections' && (
                    <span className={theme.optionsListButtonText}>{option.title}</span>
                  )}
                </button>
              </li>
            );
          }
        )}
      </ul>
    </div>
  );
};

BrandHardwareAttribute.nameString = 'BrandHardwareAttribute';

export default BrandHardwareAttribute;
