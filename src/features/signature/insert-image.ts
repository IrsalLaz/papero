import { type ImageAsset, registerAsset } from '@/core/document/assets';
import type { Page } from '@/core/document/types';
import { editedSize } from '@/core/geometry/quad';
import { useAnnotateStore } from '@/features/annotate/annotate-store';
import { addAnnotation } from '@/features/annotate/annotation-commands';

/** New signatures start a third of the page wide, in the lower half where they usually go. */
const START_WIDTH = 0.3;

/** Places a PNG on the page as an image annotation and selects it for moving. */
export async function insertImage(
  page: Page,
  png: Blob,
  origin?: Pick<ImageAsset, 'original' | 'threshold'>,
): Promise<void> {
  const asset = await registerAsset(png, origin);
  const pageSize = editedSize(page.source, page.edits);
  const width = START_WIDTH;
  // Height is a share of the page height, so the page's own aspect enters here.
  const height = ((width * pageSize.width) / pageSize.height) * (asset.height / asset.width);
  addAnnotation(page.id, {
    kind: 'image',
    x: (1 - width) / 2,
    y: Math.max(0, Math.min(1 - height, 0.7 - height / 2)),
    width,
    height,
    rotation: 0,
    assetId: asset.id,
  });
  useAnnotateStore.setState({ mode: 'select' });
}
