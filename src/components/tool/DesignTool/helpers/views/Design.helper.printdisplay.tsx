import { Text } from '@sitecore-content-sdk/nextjs';

import { DesignToolProductProps } from '../DesignTool.types';

interface PrintDisplayProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  theme: any;
  product: DesignToolProductProps;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  viewModel: any;
}

/** Print-only summary block (product name, preview images, selected options). */
export const PrintDisplay = ({ theme, product, viewModel }: PrintDisplayProps) => (
  <div className={theme.printDisplay.printDisplay}>
    <h1 className={theme.printDisplay.header}>
      <Text field={product.series}></Text> <Text field={product.category}></Text>
    </h1>
    <div className={theme.printDisplay.previews}>
      {viewModel?.interiorImage && (
        <figure className={theme.printDisplay.previewSide}>
          <img
            src={viewModel.interiorImage.src}
            alt={viewModel.interiorImage.alt}
            className={theme.printDisplay.previewSideImage}
          ></img>
          <figcaption className={theme.printDisplay.figCaption}>Interior</figcaption>
        </figure>
      )}
      {viewModel?.exteriorImage && (
        <figure className={theme.printDisplay.previewSide}>
          <img
            src={viewModel.exteriorImage.src}
            alt={viewModel.exteriorImage.alt}
            className={theme.printDisplay.previewSideImage}
          ></img>
          <figcaption className={theme.printDisplay.figCaption}>Exterior</figcaption>
        </figure>
      )}
    </div>
    <h2 className={theme.printDisplay.subHeader}>Summary</h2>
    <table className={theme.printDisplay.summaryTable}>
      <tbody>
        {viewModel?.selectedOptions?.map(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (option: any) => (
            <tr className={theme.printDisplay.tableRow} key={option.title}>
              <td className={theme.printDisplay.tableData + theme.printDisplay.tableAsset}>
                {option.title}
              </td>
              <td className={theme.printDisplay.tableData + theme.printDisplay.tableAssetValue}>
                {option.value}
              </td>
            </tr>
          )
        )}
      </tbody>
    </table>
  </div>
);
