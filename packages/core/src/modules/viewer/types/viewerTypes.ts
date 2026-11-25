import type {MarkdownRenderOptions} from '../../../components/data-display/markdown';

/** URL sources use ordinary browser fetch rules (including CORS). */
export type ViewerSource = File | Blob | string | URL;

/** Renderers supported by the portable viewer. */
export type ViewerKind =
  | 'image'
  | 'pdf'
  | 'video'
  | 'code'
  | 'text'
  | 'markdown'
  | 'csv'
  | 'docx'
  | 'pptx'
  | 'xlsx'
  | 'unsupported';

/** Host-owned source with optional metadata overrides. */
export interface ViewerFile {

  /** Portable bytes or a browser-fetchable URL; authentication stays host-owned. */
  source: ViewerSource;

  /** Explicit display name; otherwise resolved from File or URL. */
  name?: string;

  /** Explicit MIME type preferred over the supplied Blob or response metadata. */
  mimeType?: string;

  /** Optional syntax language override for code detection. */
  language?: string;

  /** Markdown image options. The viewer allows external images and uses the fetched URL as its base by default. */
  markdown?: MarkdownRenderOptions;
}

/** Conservative renderer selection and source-view capability. */
export interface ViewerType {

  /** Renderer selected for the document. */
  kind: ViewerKind;

  /** Syntax language used by highlighted code and document source views. */
  language: string;

  /** Whether the document can also display its inert source. */
  hasSource: boolean;
}
