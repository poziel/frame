/** Recognizes implementation-only defaults in current and older stylesheets. */
export function isPrivateCssDefault(name: string): boolean {
  return (
    name.startsWith('--frame-internal-default-') ||
    name.startsWith('--_frame-default-')
  );
}

/** Distinguishes theme overrides from component-local implementation values. */
export function isPublicCssToken(name: string): boolean {
  return name.startsWith('--frame-') && !name.startsWith('--frame-internal-');
}
