'use client';

import { Field, Item, LinkField, Text } from '@sitecore-content-sdk/nextjs';
import Button from 'helpers/Button/Button';
import Disclaimer from 'helpers/DisclaimerText/DisclaimerText';
import LinkWrapper from 'helpers/LinkWrapper/LinkWrapper';
import SvgIcon from 'helpers/SvgIcon/SvgIcon';
import { ComponentProps } from 'lib/component-props';
import { SitecoreIds } from 'lib/constants/sitecore-ids';
import environment from 'lib/environment';
import { getBreakpoint, useCurrentScreenType } from 'lib/utils/get-screen-type';
import { getEnum } from 'lib/utils/sitecore-utils/get-enum';
import { normalizeGuid } from 'lib/utils/string-utils/normalize-guid';
import { getMediaUrl, MediaUrlType } from 'lib/utils/url-utils/get-media-url';
import { isSvgUrl } from 'lib/utils/url-utils/is-svg-url';
import { useWebsiteContext } from 'lib/website/WebsiteContext';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';

import { ComparisonCellStyles, isCollapsibleList, renderComparisonCellValue } from './CategoryRow';
import { getComparisonObject } from './ComparisonTable.helper';
import { ComparisonSeriesChartFields, SeriesTitle } from './ComparisonTable.Types';
import { Sitecore } from '.sitecore/AndersenWindows.model';

type ComparisonSeriesTableSitecore =
  Sitecore.Components.Product.ComparisonTable.ComparisonSeriesTable;

export type ComparisonSeriesChartProps = ComponentProps &
  Omit<ComparisonSeriesTableSitecore, 'fields'> & {
    fields?: NonNullable<ComparisonSeriesTableSitecore['fields']> & ComparisonSeriesChartFields;
  };

type LegendRow =
  | { kind: 'section'; key: string; label?: string; cta?: LinkField['value'] }
  | { kind: 'row'; key: string; label?: string; fieldName: string; cta?: LinkField['value'] };

type TableConfigFields = Record<string, { value?: unknown } | undefined>;

const SECTION_TPL_ID = normalizeGuid(
  SitecoreIds.Templates.Project.AndersenCorporation.AndersenWindows.Elements.Product
    .ComparisonSection.Id
);
const SUBSECTION_TPL_ID = normalizeGuid(
  SitecoreIds.Templates.Project.AndersenCorporation.AndersenWindows.Elements.Product
    .ComparisonSubsection.Id
);

/**
 * Falls back to a guessed tableConfiguration field when a ComparisonSubsection
 * item has no titleFieldName authored — same convention ProductCompareChart
 * uses (findTcKeyForValue): try "<valueKey>SectionTitle" first, then fuzzy-match
 * valueKey against every tableConfiguration field name.
 */
const findTableConfigKeyForValue = (
  valueKey: string,
  tableConfigFields: TableConfigFields
): string | undefined => {
  const sectionTitleKey = `${valueKey}SectionTitle`;
  if ((tableConfigFields[sectionTitleKey] as Field<string> | undefined)?.value) {
    return sectionTitleKey;
  }
  const lowerVk = valueKey.toLowerCase();
  return Object.keys(tableConfigFields).find((k) => {
    const lk = k.toLowerCase();
    if (lk === lowerVk) {
      return false;
    }
    return (
      lk.endsWith(lowerVk) || lk.replace('options', '').endsWith(lowerVk) || lk.startsWith(lowerVk)
    );
  });
};

/** Same convention ProductCompareChart's `tcLink` uses: only a real link if both href and text are set. */
const resolveTableConfigLink = (
  key: string | undefined,
  tableConfigFields: TableConfigFields
): LinkField['value'] | undefined => {
  if (!key) {
    return undefined;
  }
  const value = (tableConfigFields[key] as LinkField | undefined)?.value;
  if (!value?.href || !value?.text) {
    return undefined;
  }
  return value;
};

const buildSectionRow = (
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  fields: Record<string, any> | undefined,
  el: Item,
  idx: number,
  tableConfigFields: TableConfigFields
): LegendRow => {
  const titleKey = getEnum<string>(fields?.titleFieldName);
  const ctaKey = getEnum<string>(fields?.ctaFieldName);
  const titleKeyExists = !!titleKey && titleKey in tableConfigFields;
  const label = titleKey
    ? (tableConfigFields[titleKey] as Field<string> | undefined)?.value
    : undefined;

  if (titleKey && !titleKeyExists) {
    console.warn(
      `[ComparisonSeriesChart:buildLegendRows] titleFieldName "${titleKey}" on section "${el?.displayName ?? el?.name}" ` +
        'does not match any field on tableConfiguration — label will render blank.'
    );
  }

  return {
    kind: 'section',
    key: `sec-${idx}`,
    label,
    cta: ctaKey ? (tableConfigFields[ctaKey] as LinkField | undefined)?.value : undefined,
  };
};

/**
 * Same fallback chain as ProductCompareChart's rowCta: <titleKey>CTA, then
 * <labelKey>CTA, then <labelKey minus "SectionTitle">SectionCTA, then <valueKey>SectionCTA.
 */
const resolveRowCta = (
  titleKey: string | undefined,
  labelKey: string | undefined,
  valueKey: string,
  tableConfigFields: TableConfigFields
): LinkField['value'] | undefined => {
  return (
    resolveTableConfigLink(titleKey ? `${titleKey}CTA` : undefined, tableConfigFields) ??
    resolveTableConfigLink(labelKey ? `${labelKey}CTA` : undefined, tableConfigFields) ??
    resolveTableConfigLink(
      labelKey?.endsWith('SectionTitle')
        ? `${labelKey.slice(0, -'SectionTitle'.length)}SectionCTA`
        : undefined,
      tableConfigFields
    ) ??
    resolveTableConfigLink(`${valueKey}SectionCTA`, tableConfigFields)
  );
};

const buildSubsectionRow = (
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  fields: Record<string, any> | undefined,
  el: Item,
  idx: number,
  tableConfigFields: TableConfigFields
): LegendRow | undefined => {
  const titleKey = getEnum<string>(fields?.titleFieldName);
  const valueKey = getEnum<string>(fields?.valueFieldName);
  if (!valueKey) {
    console.warn('[ComparisonSeriesChart:buildLegendRows] row skipped: no valueFieldName', {
      idx,
      itemName: el?.displayName ?? el?.name,
      itemId: el?.id,
      valueFieldNameRaw: fields?.valueFieldName,
    });
    return undefined;
  }
  const titleKeyExists = !!titleKey && titleKey in tableConfigFields;
  const labelKey = titleKeyExists
    ? titleKey
    : findTableConfigKeyForValue(valueKey, tableConfigFields);
  const label = labelKey
    ? (tableConfigFields[labelKey] as Field<string> | undefined)?.value
    : undefined;

  if (titleKey && !titleKeyExists) {
    console.warn(
      `[ComparisonSeriesChart:buildLegendRows] titleFieldName "${titleKey}" on row "${el?.displayName ?? el?.name}" ` +
        'does not match any field on tableConfiguration — falling back to fuzzy match.'
    );
  }
  if (!label) {
    console.warn(
      `[ComparisonSeriesChart:buildLegendRows] row "${el?.displayName ?? el?.name}" (valueFieldName "${valueKey}") ` +
        'could not resolve a label from titleFieldName, the "<valueKey>SectionTitle" convention, or a fuzzy ' +
        'match against tableConfiguration fields — label will render blank.'
    );
  }

  return {
    kind: 'row',
    key: `row-${idx}`,
    label,
    fieldName: valueKey,
    cta: resolveRowCta(titleKey, labelKey, valueKey, tableConfigFields),
  };
};

const buildLegendRows = (
  tableStructure: Item[] | undefined,
  tableConfigFields: TableConfigFields
): LegendRow[] => {
  const rows: LegendRow[] = [];

  (tableStructure ?? []).forEach((el, idx) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fields = el?.fields as Record<string, any> | undefined;
    const tplId = normalizeGuid((fields?._AW_TemplateId as Field<string> | undefined)?.value ?? '');

    if (tplId === SECTION_TPL_ID) {
      rows.push(buildSectionRow(fields, el, idx, tableConfigFields));
    } else if (tplId === SUBSECTION_TPL_ID) {
      const row = buildSubsectionRow(fields, el, idx, tableConfigFields);
      if (row) {
        rows.push(row);
      }
    }
  });

  return rows;
};

/** Product link lists show this many before "+N more" — same as the Within Series chart. */
const maxVisibleLinks = (isMobile: boolean) => (isMobile ? 2 : 3);

const cellKey = (rowKey: string, seriesIdx: number) => `${rowKey}:${seriesIdx}`;

/**
 * Lines a cell takes up as rendered: a collapsed link list shows `maxVisible`
 * entries plus the "+N more" button; an expanded one shows every entry plus
 * "show less".
 */
const visibleLineCount = (
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  value: any,
  maxVisible: number,
  expanded: boolean
): number => {
  if (!Array.isArray(value)) {
    return 1;
  }
  const total = Math.max(value.length, 1);
  if (!isCollapsibleList(value) || total <= maxVisible) {
    return total;
  }
  return (expanded ? total : maxVisible) + 1;
};

/**
 * Fixed (not min-) pixel height per legend row, shared by the legend label and
 * every card's cell for that row so they always line up — same technique
 * ProductCompareChart uses (SECTION_HEIGHT/ROW_HEIGHT constants), except sized
 * per-row from the row's actual tallest value instead of one constant for
 * every row. Cells clip (`overflow-hidden`) rather than grow, so one card's
 * content can never push its own later rows out of alignment with the rest.
 * Expanding a "+N more" cell grows its whole row, so every card stays aligned.
 */
const computeRowHeights = (
  legendRows: LegendRow[],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  comparisonObject: any,
  seriesCount: number,
  isMobile: boolean,
  expandedCells: ReadonlySet<string>
): number[] => {
  const lineHeight = isMobile ? 24 : 30;
  const basePadding = isMobile ? 32 : 70;
  const baseMinHeight = isMobile ? 130 : 64;
  const maxVisible = maxVisibleLinks(isMobile);

  return legendRows.map((row) => {
    if (row.kind === 'section') {
      return isMobile ? 32 : 44;
    }
    let maxEntries = 1;
    for (let seriesIdx = 0; seriesIdx < seriesCount; seriesIdx += 1) {
      const value = comparisonObject?.[row.fieldName]?.[seriesIdx];
      const expanded = expandedCells.has(cellKey(row.key, seriesIdx));
      maxEntries = Math.max(maxEntries, visibleLineCount(value, maxVisible, expanded));
    }
    return Math.max(baseMinHeight, basePadding + maxEntries * lineHeight);
  });
};

type ChartLayout = {
  wrapper: string;
  legendPanel: string;
  legendHeader: string;
  legendHeaderHeight: { base: string; withCta: string };
  eyebrow: string;
  title: string;
  description: string;
  introCta: string;
  legendCta: string;
  scroller: string;
  card: string;
  cardHeader: string;
  cardHeaderHeight: { base: string; withCta: string };
  cardHeaderOffset: number;
  cardImage: string;
  cardTitle: string;
  cell: string;
  cardCta: string;
  exploreAll: string;
  exploreAllIcon: string;
  scrollAmount: number;
  cellStyles: ComparisonCellStyles;
  /** Top inset (px) for product link lists, which are top-aligned across cards. */
  linkListTopPadding: number;
};

const SWATCH_CLASSES =
  'mx-xxxs h-6.25 w-6.25 overflow-hidden rounded-full border border-black/50 [&_img]:h-full! [&_img]:w-full! [&_img]:object-cover';

const LAYOUT: Record<'mobile' | 'desktop', ChartLayout> = {
  mobile: {
    wrapper: 'gap-1 p-2.5',
    legendPanel: 'min-w-32.5 max-w-32.5 px-2 pt-3.25 pb-15',
    legendHeader: 'gap-1 pb-2',
    legendHeaderHeight: { base: 'min-h-[130px]', withCta: 'min-h-[176px]' },
    eyebrow: 'text-[12px] leading-tight',
    title: 'text-[20px] leading-tight',
    description: 'text-[12px]',
    introCta:
      'mt-1 w-full! justify-center whitespace-normal px-2! py-1! border-2! text-[10px]! leading-tight!',
    legendCta: 'text-[10px]',
    scroller: 'gap-2 px-2',
    card: 'min-w-[160px] w-[160px] px-2 py-3',
    cardHeader: 'gap-1 pb-2',
    cardHeaderHeight: { base: 'h-[130px]', withCta: 'h-[176px]' },
    cardHeaderOffset: 0,
    cardImage: 'h-[92px]',
    cardTitle: 'text-[16px]',
    cell: 'text-[12px]',
    linkListTopPadding: 16,
    cardCta: 'mt-1',
    exploreAll: 'min-w-[145px] w-[145px]',
    exploreAllIcon: 'h-6 w-6',
    scrollAmount: 168,
    cellStyles: {
      textClasses: 'text-[12px]! [&_p]:text-[12px]!',
      linkClasses: 'font-serif! text-primary text-[10px]',
      priceClasses:
        'font-sans! font-bold text-[#B3B3B3] text-[16px] tracking-[0.5px] no-underline! [&_*]:no-underline!',
      priceLevelClasses: 'font-bold text-black',
      boldPriceRange: true,
      swatchClasses: SWATCH_CLASSES,
    },
  },
  desktop: {
    wrapper: 'gap-5 py-3.75',
    legendPanel: 'min-w-50 max-w-77.5 px-10 pt-[4px] pb-23.25',
    legendHeader: 'gap-1.5 pt-4 pb-3',
    legendHeaderHeight: { base: 'min-h-[192px]', withCta: 'min-h-[248px]' },
    eyebrow: 'text-[18px]',
    title: 'text-[36px] leading-tight',
    description: 'text-[16px]',
    introCta: 'mt-2 w-full! justify-center',
    legendCta: 'text-[14px]',
    scroller: 'gap-3 px-6',
    card: 'min-w-[280px] w-[280px] px-2.5 py-5',
    cardHeader: 'gap-1.5 pb-3',
    cardHeaderHeight: { base: 'h-[175px]', withCta: 'h-[231px]' },
    cardHeaderOffset: 17,
    cardImage: 'h-[140px]',
    cardTitle: 'text-[18px]',
    cell: 'text-[14px]',
    linkListTopPadding: 32,
    cardCta: 'mt-3',
    exploreAll: 'min-w-[163px] w-[163px]',
    exploreAllIcon: 'h-9 w-9',
    scrollAmount: 292,
    cellStyles: {
      textClasses: 'text-[14px]! [&_p]:text-[14px]!',
      linkClasses: 'font-serif! text-primary text-[14px]',
      priceClasses:
        'font-sans! font-bold text-[#B3B3B3] text-[18px] tracking-[0.5px] no-underline! [&_*]:no-underline!',
      priceLevelClasses: 'font-bold text-black',
      boldPriceRange: true,
      swatchClasses: SWATCH_CLASSES,
    },
  },
};

type ChartFields = NonNullable<ComparisonSeriesChartProps['fields']>;
type SiteInfo = ReturnType<typeof useWebsiteContext>['siteInfo'];

const ChartIntro = ({ fields, layout }: { fields: ChartFields; layout: ChartLayout }) => {
  const { chartEyebrow, chartTitle, chartDescription, chartCtaLink } = fields;
  return (
    <>
      {chartEyebrow?.value && (
        <Text
          tag="h4"
          field={chartEyebrow}
          className={`font-serif! font-bold uppercase tracking-[0.9px] text-[#F26924] ${layout.eyebrow}`}
        />
      )}
      {chartTitle?.value && (
        <Text
          tag="h2"
          field={chartTitle}
          className={`font-sans! font-bold line-clamp-3 ${layout.title}`}
        />
      )}
      {chartDescription?.value && (
        <Text
          tag="p"
          field={chartDescription}
          className={`text-[#555] font-serif! leading-snug ${layout.description}`}
        />
      )}
      {chartCtaLink?.value?.href && (
        <Button
          field={chartCtaLink}
          variant={fields.chartCtaStyle}
          icon={fields.chartCtaIcon}
          classes={layout.introCta}
        />
      )}
    </>
  );
};

const LegendRowLabel = ({ row, layout }: { row: LegendRow; layout: ChartLayout }) => (
  <>
    <span className={row.kind === 'section' ? 'font-bold uppercase tracking-wide' : ''}>
      {row.label}
    </span>
    {row.cta?.href && (
      <LinkWrapper
        field={row.cta}
        ariaLabel={{ value: row.label ?? '' }}
        className={`mt-0.5 inline-block font-serif! font-demi text-[#F26924] underline underline-offset-2 hover:no-underline ${layout.legendCta}`}
      />
    )}
  </>
);

const ScrollButton = ({
  direction,
  onClick,
}: {
  direction: 'left' | 'right';
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`absolute ${direction === 'left' ? 'left-0' : 'right-0'} top-1/2 z-10 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 shadow-md border border-[#E0E0E0] text-[#000000] hover:bg-[#000000] hover:text-white transition-colors duration-200`}
    aria-label={`Scroll ${direction}`}
  >
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points={direction === 'left' ? '15 18 9 12 15 6' : '9 6 15 12 9 18'} />
    </svg>
  </button>
);

const parseDimension = (value: unknown, fallback = 100): number => {
  let parsed: number;
  if (typeof value === 'number') {
    parsed = value;
  } else if (typeof value === 'string') {
    parsed = Number.parseInt(value, 10);
  } else {
    parsed = Number.NaN;
  }
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

type SeriesCardProps = {
  title: SeriesTitle | undefined;
  seriesIdx: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  comparisonObject: any;
  legendRows: LegendRow[];
  rowHeights: number[];
  layout: ChartLayout;
  cardHeaderStyle: { height: number } | undefined;
  cardHeaderHeight: string;
  showDestinationCta: boolean;
  siteInfo: SiteInfo;
  maxVisible: number;
  expandedCells: ReadonlySet<string>;
  onToggleCell: (key: string) => void;
};

const SeriesCard = ({
  title,
  seriesIdx,
  comparisonObject,
  legendRows,
  rowHeights,
  layout,
  cardHeaderStyle,
  cardHeaderHeight,
  showDestinationCta,
  siteInfo,
  maxVisible,
  expandedCells,
  onToggleCell,
}: SeriesCardProps) => {
  const image = title?.image;
  return (
    <div
      className={`flex flex-col items-start rounded bg-white border border-[#EAEAEA] shadow-[0px_4px_12px_rgba(0,0,0,0.04)] ${layout.card}`}
    >
      <div
        style={cardHeaderStyle}
        className={`flex w-full shrink-0 flex-col justify-start ${layout.cardHeader} ${cardHeaderStyle ? '' : cardHeaderHeight}`}
      >
        <div className={`flex ${layout.cardImage} w-full items-center justify-center`}>
          {image?.src && (
            <Image
              src={getMediaUrl(image.src, MediaUrlType.Cdn, siteInfo!, environment)}
              width={parseDimension(image.width)}
              height={parseDimension(image.height)}
              alt={(image.alt as string | undefined) || title?.title || ''}
              unoptimized={isSvgUrl(image.src)}
              className="h-full w-auto object-contain"
            />
          )}
        </div>
        <div className={`text-center font-sans! font-bold ${layout.cardTitle}`}>
          <span className="line-clamp-2">{title?.title}</span>
        </div>
      </div>

      {legendRows.map((row, rowIdx) => {
        const value = row.kind === 'row' ? comparisonObject[row.fieldName]?.[seriesIdx] : undefined;
        const isLinkList = isCollapsibleList(value);
        return (
          <div
            key={row.key}
            style={{
              height: rowHeights[rowIdx],
              paddingTop: isLinkList ? layout.linkListTopPadding : undefined,
            }}
            className={`flex w-full shrink-0 flex-col items-center gap-0.5 overflow-hidden border-b border-[#CCC] font-serif! py-3 text-center ${isLinkList ? 'justify-start' : 'justify-center'} ${layout.cell}`}
          >
            {row.kind === 'row' &&
              renderComparisonCellValue(value, layout.cellStyles, {
                maxVisible,
                expanded: expandedCells.has(cellKey(row.key, seriesIdx)),
                onToggle: () => onToggleCell(cellKey(row.key, seriesIdx)),
              })}
          </div>
        );
      })}

      {showDestinationCta && title?.url?.value?.href && (
        <div className={`flex w-full items-stretch justify-center ${layout.cardCta}`}>
          <LinkWrapper
            field={title.url}
            ariaLabel={{ value: title.title ?? '' }}
            className="flex w-full items-center justify-center gap-1 whitespace-normal rounded-lg border-4 border-theme-btn-border bg-theme-btn-bg px-m py-[9px] text-center font-sans text-button font-heavy text-theme-btn-text no-underline hover:border-theme-btn-border-hover hover:bg-theme-btn-bg-hover hover:text-theme-btn-text-hover"
          >
            <SvgIcon icon="arrow" className="ml-xxxs" />
          </LinkWrapper>
        </div>
      )}
    </div>
  );
};

const ExploreAllCard = ({ field, layout }: { field: LinkField; layout: ChartLayout }) => (
  <div
    className={`flex shrink-0 items-stretch justify-center rounded border border-[#EAEAEA] bg-white text-center shadow-[0px_4px_12px_rgba(0,0,0,0.04)] ${layout.exploreAll}`}
  >
    <LinkWrapper
      field={field}
      ariaLabel={{ value: 'Explore all series' }}
      className="flex flex-col items-center justify-center gap-2 px-2 font-serif! text-[#666] line-clamp-2 text-[14px]"
    >
      <span
        className={`inline-flex items-center justify-center rounded-full border border-[#E0E0E0] ${layout.exploreAllIcon}`}
      >
        <SvgIcon icon="arrow-right" size="sm" />
      </span>{' '}
    </LinkWrapper>
  </div>
);

/**
 * Redesigned series compare chart: left legend column + one bordered card per
 * series, matching the ProductCompareChart visual pattern (independent
 * flex-column cards, fixed per-row heights) but without its product-type
 * filter step (this chart always shows every series in `seriesToCompare`).
 * Only rendered when `enableRedesignedLayout` is checked on the datasource —
 * see ComparisonTable.tsx for the gate. Existing datasources are unaffected.
 */
export const ComparisonSeriesChart = (props: ComparisonSeriesChartProps) => {
  const { currentScreenWidth } = useCurrentScreenType();
  const isMobile = currentScreenWidth <= getBreakpoint('ml');
  const scrollableSectionRef = useRef<HTMLDivElement>(null);
  const { siteInfo } = useWebsiteContext();

  const [expandedCells, setExpandedCells] = useState<ReadonlySet<string>>(() => new Set());
  const toggleCell = (key: string) =>
    setExpandedCells((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });

  const legendHeaderRef = useRef<HTMLDivElement>(null);
  const [legendHeaderHeight, setLegendHeaderHeight] = useState<number>();
  useEffect(() => {
    const el = legendHeaderRef.current;
    if (!el || typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(() => setLegendHeaderHeight(el.offsetHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  if (!props.fields) {
    return <></>;
  }

  const comparisonObject = getComparisonObject(props.fields, false);
  const seriesToCompare = props.fields.seriesToCompare ?? [];
  const tableConfigFields = (props.fields.tableConfiguration?.fields ?? {}) as TableConfigFields;
  const legendRows = buildLegendRows(props.fields.tableStructure, tableConfigFields);

  if (!comparisonObject) {
    return <></>;
  }

  const rowHeights = computeRowHeights(
    legendRows,
    comparisonObject,
    seriesToCompare.length,
    isMobile,
    expandedCells
  );

  const layout = LAYOUT[isMobile ? 'mobile' : 'desktop'];
  const ctaVariant = props.fields.chartCtaLink?.value?.href ? 'withCta' : 'base';
  const cardHeaderStyle = legendHeaderHeight
    ? { height: legendHeaderHeight - layout.cardHeaderOffset }
    : undefined;

  const scrollBy = (left: number) =>
    scrollableSectionRef.current?.scrollBy({ left, behavior: 'smooth' });

  return (
    <>
      <div className="col-span-12">
        <div className="relative">
          <div className={`flex ${layout.wrapper}`}>
            {/* ── Left legend panel ── */}
            <div
              className={`shrink-0 bg-white shadow-[10px_0_14px_-20px_rgb(0,0,0)] ${layout.legendPanel}`}
            >
              <div
                ref={legendHeaderRef}
                className={`flex w-full shrink-0 flex-col justify-start ${layout.legendHeader} ${layout.legendHeaderHeight[ctaVariant]}`}
              >
                <ChartIntro fields={props.fields} layout={layout} />
              </div>

              {legendRows.map((row, rowIdx) => (
                <div
                  key={row.key}
                  style={{ height: rowHeights[rowIdx] }}
                  className="flex flex-col justify-center overflow-hidden border-b border-[#CCC] font-serif! py-3 text-[14px]"
                >
                  <LegendRowLabel row={row} layout={layout} />
                </div>
              ))}
            </div>

            {/* ── Series cards ── */}
            <div className="relative flex-1 min-w-0">
              {!isMobile && (
                <>
                  <ScrollButton direction="left" onClick={() => scrollBy(-layout.scrollAmount)} />
                  <ScrollButton direction="right" onClick={() => scrollBy(layout.scrollAmount)} />
                </>
              )}

              <div
                ref={scrollableSectionRef}
                className={`relative flex overflow-x-auto overflow-y-hidden scroll-smooth ${layout.scroller}`}
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
              >
                {seriesToCompare.map((series: Item, seriesIdx: number) => (
                  <SeriesCard
                    key={series.id ?? seriesIdx}
                    title={comparisonObject.seriesTitles?.[seriesIdx]}
                    seriesIdx={seriesIdx}
                    comparisonObject={comparisonObject}
                    legendRows={legendRows}
                    rowHeights={rowHeights}
                    layout={layout}
                    cardHeaderStyle={cardHeaderStyle}
                    cardHeaderHeight={layout.cardHeaderHeight[ctaVariant]}
                    showDestinationCta={!!props.fields?.seriesDestinationCta?.value}
                    siteInfo={siteInfo}
                    maxVisible={maxVisibleLinks(isMobile)}
                    expandedCells={expandedCells}
                    onToggleCell={toggleCell}
                  />
                ))}
                {/* ── Final column CTA ── */}
                {props.fields.exploreAllSeries?.value?.href && (
                  <ExploreAllCard field={props.fields.exploreAllSeries} layout={layout} />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="col-span-12 pb-5" />

      {props.fields.disclaimerText && (
        <div className="col-span-12">
          <Disclaimer
            disclaimerClasses="font-serif! italic text-[10px]! [&_p]:text-[10px]!"
            fields={props.fields}
          />
        </div>
      )}
    </>
  );
};
