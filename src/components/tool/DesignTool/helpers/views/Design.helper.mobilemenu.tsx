import { Text } from '@sitecore-content-sdk/nextjs';
import LinkWrapper from 'helpers/LinkWrapper/LinkWrapper';
import SvgIcon from 'helpers/SvgIcon/SvgIcon';

import { DesignToolOptionDataProps } from '../DesignTool.helper';
import { DesignToolProductProps } from '../DesignTool.types';
import { GetUrlParts } from '../js/utils';

interface DesignMobileMenuProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  theme: any;
  product: DesignToolProductProps;
  options: DesignToolOptionDataProps[];
  asPath: string;
  isVisible: boolean;
  onClose: () => void;
  onGoToStart: () => void;
  onResetDesign: () => void;
}

/** Slide-in mobile menu (Start Over / Clear My Choices / product link / variants). */
export const DesignMobileMenu = ({
  theme,
  product,
  options,
  asPath,
  isVisible,
  onClose,
  onGoToStart,
  onResetDesign,
}: DesignMobileMenuProps) => (
  <div className={theme.mobileMenu.mobileMenu} style={{ display: isVisible ? 'block' : 'none' }}>
    <button
      className={theme.mobileMenu.closeButton}
      title="Close"
      aria-label="Close"
      onClick={onClose}
    >
      <SvgIcon icon={'close'} size="25" className={theme.mobileMenu.closeButtonIcon}></SvgIcon>
    </button>
    <ul className={theme.mobileMenu.list}>
      <li className={theme.mobileMenu.listItem}>
        <a
          href="#/"
          className={theme.mobileMenu.listItemLink + theme.mobileMenu.listItemStartOver}
          title="Start Over"
          aria-label="Start Over"
          onClick={(e) => {
            e.preventDefault();
            onGoToStart();
          }}
        >
          <SvgIcon
            icon={'reset'}
            size="20"
            className={theme.mobileMenu.listItemLinkIcon + theme.mobileMenu.listItemStartOverIcon}
          ></SvgIcon>
          Start Over
        </a>
      </li>
      <li className={theme.mobileMenu.listItem}>
        <button
          className={theme.mobileMenu.listItemLink}
          title="Clear My Choices"
          aria-label="Clear My Choices"
          onClick={() => {
            onClose();
            onResetDesign();
          }}
        >
          <SvgIcon icon={'close'} size="20" className={theme.mobileMenu.listItemLinkIcon}></SvgIcon>
          Clear My Choices
        </button>
      </li>
      <li className={theme.mobileMenu.listItem}>
        <LinkWrapper
          field={product.links.detail}
          className={theme.mobileMenu.listItemLink}
          ariaLabel={{
            value: product.links.detail || 'product links detail',
          }}
        >
          <SvgIcon icon={'cube'} size="40" className={theme.mobileMenu.listItemLinkIcon}></SvgIcon>
        </LinkWrapper>
      </li>
    </ul>
    <div className={theme.mobileMenu.options}>
      <p className={theme.mobileMenu.optionsText}>Design a Different</p>
      <ul className={theme.mobileMenu.optionsList}>
        {options.map(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (option: any) => (
            <li key={option.id} className={theme.mobileMenu.optionsListItem}>
              <a
                href={'#/' + option.id}
                className={theme.mobileMenu.optionsListItemLink}
                title={option.heading?.value}
                aria-label={option.heading?.value}
                onClick={(e) => {
                  e.preventDefault();
                  const urlParts = GetUrlParts(asPath);
                  globalThis.history.pushState(null, '', `${urlParts.pathName}#/${option.id}`);
                }}
              >
                {option.icon && (
                  <img
                    className={theme.mobileMenu.optionsListItemLinkImage}
                    src={option.icon?.src}
                    alt={option.icon?.title}
                  ></img>
                )}
                <Text field={option.heading}></Text>
              </a>
            </li>
          )
        )}
      </ul>
    </div>
  </div>
);
