import { Link } from '@sitecore-content-sdk/nextjs';
import classNames from 'classnames';
import PriceLevel from 'helpers/PriceLevel/PriceLevel';
import { RichTextWrapper } from 'helpers/RichTextWrapper';
import { isSvgUrl } from 'lib/utils/url-utils/is-svg-url';
import Image from 'next/image';

import { isPriceRange } from '../price-range';
import { CategoryDataItem, CategoryDataProps } from './ComparisonTable.Types';
import { DEFAULT_SWATCH_CLASSES, Swatches } from './Swatches';

const guidRegex =
  /^\{[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}\}$/;

export type ComparisonCellStyles = {
  textClasses?: string;
  linkClasses?: string;
  priceClasses?: string;
  priceLevelClasses?: string;
  boldPriceRange?: boolean;
  swatchClasses?: string;
};

const DEFAULT_CELL_STYLES: Required<ComparisonCellStyles> = {
  textClasses: 'text-small!',
  linkClasses: 'text-primary',
  priceClasses: 'text-gray text-sm-xxs font-medium font-sans!',
  priceLevelClasses: 'text-black font-heavy',
  boldPriceRange: false,
  swatchClasses: DEFAULT_SWATCH_CLASSES,
};

const renderText = (value: string, styles: Required<ComparisonCellStyles>, key?: number) => (
  <RichTextWrapper
    key={key}
    classes={classNames(
      styles.textClasses,
      styles.boldPriceRange && isPriceRange(value) && 'font-bold'
    )}
    field={{ value }}
  />
);

const renderNestedEntry = (
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  _item: any,
  _itemIndex: number,
  styles: Required<ComparisonCellStyles>
) => {
  if (typeof _item === 'string') {
    if (guidRegex.test(_item)) {
      return null;
    }
    return renderText(_item ?? '', styles, _itemIndex);
  }
  if ('src' in _item) {
    return (
      <Image
        key={_itemIndex}
        src={_item.src}
        width={_item.width}
        height={_item.height}
        unoptimized={isSvgUrl(_item.src)}
        alt={_item.alt}
      />
    );
  }
  return null;
};

/** One entry of an array value: nested array, link object, or plain string. */
const renderArrayEntry = (
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  item: any,
  styles: Required<ComparisonCellStyles>,
  linkClassName?: string
) => {
  if (Array.isArray(item)) {
    return item.map((nested, nestedIndex) => renderNestedEntry(nested, nestedIndex, styles));
  }
  if (item?.href) {
    // Render array of links
    return (
      <div className={styles.linkClasses}>
        <Link field={item} className={linkClassName} />
      </div>
    );
  }
  return renderText((item as string) || '-', styles);
};

/**
 * Opt-in "+N more" collapse for link lists, matching the Within Series chart's
 * NamedItemsCell. The caller owns `expanded` so it can size the row to fit.
 */
export type ComparisonCellCollapse = {
  maxVisible: number;
  expanded: boolean;
  onToggle: () => void;
};

/** A list of product links (the Product Type rows) — the only arrays that collapse. */
export const isCollapsibleList = (data: unknown): data is unknown[] =>
  Array.isArray(data) &&
  data.some((item) => !Array.isArray(item) && typeof item === 'object' && !!item?.href);

const renderArrayValue = (
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any[],
  styles: Required<ComparisonCellStyles>,
  collapse?: ComparisonCellCollapse
) => {
  if (data.length === 0) {
    return '-';
  }
  // Collapsible link lists also take the Within Series look: names stacked with
  // no extra padding, underlined on hover.
  const namedList = !!collapse && isCollapsibleList(data);
  const overflow = namedList && collapse ? data.length - collapse.maxVisible : 0;
  const expanded = collapse?.expanded ?? false;
  const visible = overflow > 0 && !expanded ? data.slice(0, collapse?.maxVisible) : data;

  return (
    <>
      {visible.map((item, index) => (
        <div className={namedList ? undefined : 'py-xxxs'} key={index}>
          {/* There can be array of items or item as a string */}
          {renderArrayEntry(item, styles, namedList ? 'hover:underline' : undefined)}
        </div>
      ))}
      {overflow > 0 && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            collapse?.onToggle();
          }}
          className="mt-1 cursor-pointer border-none bg-transparent p-0 text-[#F26924] underline"
        >
          {expanded ? 'show less' : `+${overflow} more`}
        </button>
      )}
    </>
  );
};

const renderPriceLevelValue = (
  priceLevel: string | undefined,
  styles: Required<ComparisonCellStyles>
) => {
  if (!priceLevel) {
    return '-';
  }
  return (
    <PriceLevel
      priceLevel={Number.parseInt(priceLevel)}
      priceClasses={styles.priceClasses}
      priceLevelClasses={styles.priceLevelClasses}
    />
  );
};

const renderCellContent = (
  data: NonNullable<CategoryDataItem>,
  styles: Required<ComparisonCellStyles>,
  collapse?: ComparisonCellCollapse
) => {
  if (data.hasOwnProperty('priceLevel')) {
    return renderPriceLevelValue(data.priceLevel, styles);
  }
  if (Array.isArray(data)) {
    return renderArrayValue(data, styles, collapse);
  }
  if (typeof data === 'string') {
    return renderText(data || '-', styles);
  }
  if ('swatches' in data) {
    return (
      <div className="flex flex-col items-center justify-center">
        <Swatches swatchesCollection={data} swatchClasses={styles.swatchClasses} />
        {data.swatchCollectionComments && (
          <RichTextWrapper
            classes={classNames(styles.textClasses, 'mt-xxs')}
            field={{ value: data.swatchCollectionComments }}
          />
        )}
      </div>
    );
  }
  if ('href' in data && 'text' in data) {
    return (
      <div className={styles.linkClasses}>
        <Link field={data} />
      </div>
    );
  }
  return null;
};

/**
 * Renders a single comparison-table cell value. Shared with ComparisonSeriesChart
 * (the redesigned series chart) so both layouts render the same object data
 * shapes produced by getComparisonObject/getValueByKey identically. Pass `styles`
 * to override the legacy table's typography, and `collapse` to cut product
 * link lists down to "+N more" (off by default, so the legacy table is unchanged).
 */
export const renderComparisonCellValue = (
  data: CategoryDataItem,
  styles?: ComparisonCellStyles,
  collapse?: ComparisonCellCollapse
) => {
  if (!data) {
    return <div className="flex min-h-[48px] items-center justify-center">-</div>;
  }
  return <div>{renderCellContent(data, { ...DEFAULT_CELL_STYLES, ...styles }, collapse)}</div>;
};

export const CategoryRow = (
  props: { data: CategoryDataProps } & { totalNumberOfSeries: number }
) => {
  return (
    <div className="flex w-full">
      {props.data?.length > 0 &&
        props.data.map((_data, index) => (
          <div
            className="relative my-xxs flex min-w-[50.1%] items-center justify-center border-r border-gray p-xs text-center text-small last:border-none ml:w-full ml:min-w-0"
            key={index}
          >
            {renderComparisonCellValue(_data)}
            {props.data?.length < props.totalNumberOfSeries && index === props.data?.length - 1 && (
              <div className="absolute left-full top-0 w-full pl-xxs pr-xs">&nbsp;</div>
            )}
          </div>
        ))}
    </div>
  );
};
