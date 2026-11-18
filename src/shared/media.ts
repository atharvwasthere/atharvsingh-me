/** Base URL of the media origin. Locally it is the git-ignored .media/ folder; in production it is the R2 media domain. */
export const MEDIA_BASE: string = (import.meta.env.PUBLIC_MEDIA_BASE ?? '/__media').replace(/\/$/, '');

/** Every media reference goes through here, so switching the delivery scheme is a one-function change. */
export const mediaUrl = (key: string): string => `${MEDIA_BASE}/${key.replace(/^\//, '')}`;
