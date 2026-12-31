/**
 * Large photo tiles. The columns follow the width of the container, not of the
 * viewport: an album in a third of the page must not shrink to thumbnails.
 */
export const PHOTO_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-3';
