import SvgIcon from 'helpers/SvgIcon/SvgIcon';
import React from 'react';

const optionalStepTitles = new Set<string>(['Hardware', 'Grilles', 'Blinds', 'Trim']);

/** Steps that the progress bar labels as optional rather than required. */
export const isOptionalStep = (title: string): boolean => optionalStepTitles.has(title);

/**
 * Picks the step-circle size class for a progress-bar item.
 * Extracted from the inline if/else chain so both progress-bar variants share
 * one source and the `Design` view stays within the complexity budget.
 */
const getStepSizeClass = (
  title: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  theme: any,
  variant: 'mobile' | 'desktop'
): string => {
  if (title === 'Summary') {
    return variant === 'mobile' ? theme.progressBarSummaryMobile : theme.progressBarSummary;
  }
  if (isOptionalStep(title)) {
    return variant === 'mobile' ? theme.progressBarOptionalMobile : theme.progressBarOptional;
  }
  return variant === 'mobile' ? theme.progressBarRequiredMobile : theme.progressBarRequired;
};

interface DesignProgressBarProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  items: any[] | undefined;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  theme: any;
  variant: 'mobile' | 'desktop';
  attributeIndex: number;
  goToStep: (index: number) => void;
  listRef: React.RefObject<HTMLUListElement | null>;
}

/**
 * Renders the Design Tool step indicator. The mobile variant places the step
 * circle beside the label; the desktop variant nests it inside the label
 * container — matching the original markup exactly.
 */
export const DesignProgressBar = ({
  items,
  theme,
  variant,
  attributeIndex,
  goToStep,
  listRef,
}: DesignProgressBarProps) => {
  const isMobile = variant === 'mobile';

  return (
    <ul
      className={
        theme.progressBar + (isMobile ? theme.progressBarMobile : theme.progressBarDesktop)
      }
      ref={listRef}
    >
      {items?.map(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (progressBarItem: any, index: number) => {
          const isActive = attributeIndex >= progressBarItem.startIndex;
          const stepSizeClass = getStepSizeClass(progressBarItem.title, theme, variant);
          const title = progressBarItem.title;

          const label = (
            <>
              <div className="text-base leading-normal font-medium">{title}</div>
              <span className="mt-1 block text-[12px] leading-none font-normal">
                {title !== 'Summary' && (isOptionalStep(title) ? 'Optional' : 'Required')}
              </span>
            </>
          );

          const stepCircle = (
            <span
              className={[
                theme.progressBarStep,
                isActive ? 'bg-orange-500' : 'bg-gray-300',
                stepSizeClass,
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {/* Show tick - ONLY for required steps */}
              {!isOptionalStep(title) && title !== 'Summary' && (
                <SvgIcon icon={'tick'} className="size-[65%]"></SvgIcon>
              )}
            </span>
          );

          const nameClass =
            theme.progressBarName +
            (attributeIndex >= progressBarItem.startIndex ? ' done ' : '') +
            ' h-[40px] lg:h-[48px] flex flex-col justify-start items-center';

          return (
            <li
              className={isMobile ? theme.progressBarItemMobile : theme.progressBarItem}
              key={index + progressBarItem?.title}
            >
              <button
                className={theme.progressBarButton}
                title={'Move to ' + title + ' step' + (isMobile ? '' : '.')}
                aria-label={'Move to ' + title + ' step' + (isMobile ? '' : '.')}
                onClick={() => {
                  goToStep(progressBarItem.startIndex);
                }}
              >
                {isMobile ? (
                  <>
                    <span className={nameClass} id={`Tab-${progressBarItem.startIndex}`}>
                      {label}
                    </span>
                    {stepCircle}
                  </>
                ) : (
                  <span className={nameClass} id={`Tab-${progressBarItem.startIndex}`}>
                    {label}
                    {stepCircle}
                  </span>
                )}
              </button>
            </li>
          );
        }
      )}
    </ul>
  );
};
