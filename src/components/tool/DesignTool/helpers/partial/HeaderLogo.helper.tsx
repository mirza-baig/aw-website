// Global
import ImageWrapper from 'helpers/Media/ImageWrapper';
import { Dispatch, SetStateAction, useEffect } from 'react';
import { useTheme } from 'src/lib/context/ThemeContext';

// Components
import { DesignToolDataProps } from '../DesignTool.helper';
import { HeaderLogoTheme, HeaderLogoThemeSubType } from './HeaderLogo.theme';

export type DesignToolHeaderLogoProps = {
  props: DesignToolDataProps;
  navigationVisible: boolean;
  setNavigationVisible: Dispatch<SetStateAction<boolean>>;
};

export const HeaderLogo = ({
  props,
  navigationVisible,
  setNavigationVisible,
}: DesignToolHeaderLogoProps) => {
  const { themeData } = useTheme(HeaderLogoTheme());
  const theme = themeData as HeaderLogoThemeSubType;

  const showHeader = () => {
    const header = document.querySelector('header #header');
    header?.classList?.add('visible');
    document?.body?.classList?.add('design-tool-2-navigation-visible');
    setNavigationVisible(true);
  };

  const removeNavigationClasses = () => {
    const header = document.querySelector('header #header');
    header?.classList?.remove('visible');
    document?.body?.classList?.remove('design-tool-2-navigation-visible');
    setNavigationVisible(false);
  };

  useEffect(() => {
    // Remove navigation classes on initial load
    removeNavigationClasses();

    return () => {
      // Remove navigation classes on unmount
      removeNavigationClasses();
    };
    // No dependencies, only run on unmount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return navigationVisible ? (
    <></>
  ) : (
    <button
      type="button"
      className={theme.classes.logoLink}
      title="Show Navigation"
      aria-label="Show Navigation"
      onClick={showHeader}
    >
      <ImageWrapper
        image={props?.logoImage}
        imageLayout="intrinsic"
        additionalDesktopClasses={theme.classes.imageWrapper}
      ></ImageWrapper>
    </button>
  );
};
