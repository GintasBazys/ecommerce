declare module "pdfmake/js/Printer" {
  export default class PdfPrinter {
    constructor(
      fonts: Record<string, unknown>,
      virtualfs?: unknown,
      urlResolver?: {
        resolve: (url: string, headers?: Record<string, string>) => unknown;
        resolved: () => Promise<unknown>;
      }
    );
    createPdfKitDocument(docDefinition: Record<string, unknown>, options?: Record<string, unknown>): Promise<NodeJS.EventEmitter & { end: () => void }>;
  }
}
