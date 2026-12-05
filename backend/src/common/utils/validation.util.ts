export const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export const trimToUpper = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export const escapeLike = (term: string): string =>
  term.replace(/[\\%_]/g, (ch) => `\\${ch}`);

export const IMAGE_LOCATION_PATTERN =
  /^(?:\/uploads\/(?!.*\.\.)[a-zA-Z0-9._/-]+|https?:\/\/[^\s<>'"]+)$/i;
