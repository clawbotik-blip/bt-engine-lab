/**
 * Manufacturer product shots sit on a plain background, so they are shown
 * whole with padding. Everything else is a scene photo and is cropped to fill
 * its frame. See public/images/IMAGE-SOURCES.md for where each photo came from.
 */
const STUDIO_PHOTO_PATHS = [
  "/images/products/lw-scientific/",
  "/images/products/shel-lab/",
  "/images/products/labnet/",
  // The one catalog crop still in use (SSI shaking incubators).
  "/images/products/shaking_incubator_catalog.jpg",
];

export function isStudioPhoto(src: string): boolean {
  return STUDIO_PHOTO_PATHS.some((path) => src.startsWith(path));
}
