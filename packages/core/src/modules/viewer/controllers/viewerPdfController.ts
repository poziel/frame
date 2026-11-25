import {shallowRef} from 'vue';
import type {PDFDocumentProxy} from 'pdfjs-dist';
import {ViewerPdfDocument} from '../services/pdf/viewerPdfDocument';

/** Owns one PDF.js document and its page dimensions, with cancellable replacement. */
export class ViewerPdfController {

  /** Ready document and native page sizes for the continuous view. */
  readonly layout = shallowRef<{
    document: PDFDocumentProxy;
    sizes: {width: number; height: number}[];
  }>();

  /** Worker and loading task for the latest document. */
  private current?: ViewerPdfDocument;

  /** Replaces the document and closes the worker for the superseded request. */
  async load(blob: Blob, onError: (error: unknown) => void): Promise<void> {
    this.dispose();
    const request = new ViewerPdfDocument();
    this.current = request;
    try {
      const document = await request.load(blob);
      if (!document || this.current !== request) return;
      const sizes = [];
      for (let start = 1; start <= document.numPages; start += 8) {
        const count = Math.min(8, document.numPages - start + 1);
        const batch = await Promise.all(
          Array.from({length: count}, async (_, index) => {
            const {width, height} = (
              await document.getPage(start + index)
            ).getViewport({scale: 1});
            return {width, height};
          })
        );
        if (this.current !== request) return;
        sizes.push(...batch);
      }
      this.layout.value = {document, sizes};
    } catch (error) {
      if (this.current === request) onError(error);
    }
  }

  /** Releases the active worker and clears the associated page layout. */
  dispose(): void {
    this.current?.dispose();
    this.current = undefined;
    this.layout.value = undefined;
  }
}
