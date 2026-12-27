import { dirname, join } from "node:path";
import type { InferTypeOf } from "@medusajs/framework/types";
import PdfPrinter from "pdfmake/js/Printer";
import type { Invoice } from "./models/invoice";

export const colors = {
  brand: "#21387a",
  brandSoft: "#e8eefc",
  ink: "#191f2e",
  muted: "#697386",
  border: "#dfe3ea",
  panel: "#f7f9fc",
  panelStrong: "#f1f4f8",
};
const { brandSoft, border, panel, panelStrong } = colors;

// Roboto (shipped with pdfmake) has the Lithuanian letters that the built-in PDF fonts lack. Helvetica stays
// registered for invoices stored before the switch.
const robotoDir = join(dirname(require.resolve("pdfmake/package.json")), "fonts", "Roboto");

const fonts = {
  Roboto: {
    normal: join(robotoDir, "Roboto-Regular.ttf"),
    bold: join(robotoDir, "Roboto-Medium.ttf"),
    italics: join(robotoDir, "Roboto-Italic.ttf"),
    bolditalics: join(robotoDir, "Roboto-MediumItalic.ttf"),
  },
  Helvetica: {
    normal: "Helvetica",
    bold: "Helvetica-Bold",
    italics: "Helvetica-Oblique",
    bolditalics: "Helvetica-BoldOblique",
  },
};

const printer = new PdfPrinter(fonts, undefined, {
  resolve: () => undefined,
  resolved: async () => undefined,
});

// The table styles named in the invoice content. They are functions, which stored content (JSON) can't hold.
const line = { hLineColor: () => border, vLineColor: () => border };
const tableLayouts = {
  summaryLayout: { ...line, fillColor: () => panel, hLineWidth: () => 0.6, vLineWidth: () => 0.6 },
  panelLayout: {
    ...line,
    fillColor: (rowIndex: number) => (rowIndex === 0 ? panelStrong : panel),
    hLineWidth: () => 0.7,
    vLineWidth: () => 0.7,
  },
  itemsLayout: {
    ...line,
    fillColor: (rowIndex: number) => (rowIndex === 0 ? brandSoft : rowIndex % 2 === 0 ? panel : null),
    hLineWidth: () => 0.6,
    vLineWidth: () => 0.3,
  },
  totalsLayout: {
    ...line,
    // The total is the last row; gift cards and store credit add rows above it.
    fillColor: (rowIndex: number, node: { table: { body: unknown[] } }) =>
      rowIndex === node.table.body.length - 1 ? panelStrong : rowIndex % 2 === 0 ? panel : null,
    hLineWidth: () => 0.6,
    vLineWidth: () => 0.3,
  },
};

async function renderPdf(content: Record<string, unknown>): Promise<Buffer> {
  const pdfDoc = await printer.createPdfKitDocument(content, { tableLayouts });
  const chunks: Buffer[] = [];

  return await new Promise<Buffer>((resolve, reject) => {
    pdfDoc.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
    pdfDoc.on("end", () => resolve(Buffer.concat(chunks)));
    pdfDoc.on("error", reject);
    pdfDoc.end();
  });
}

/** Whether the PDF library can draw the image. A file can look like a PNG or JPEG and still be broken. */
export async function canPrintImage(image: string): Promise<boolean> {
  try {
    await renderPdf({ content: [{ image, fit: [96, 44] }] });
    return true;
  } catch {
    return false;
  }
}

/** An issued invoice as a PDF file, the same one every time. */
export async function printInvoice(invoice: Pick<InferTypeOf<typeof Invoice>, "created_at" | "pdf_content">): Promise<Buffer> {
  const content = structuredClone(invoice.pdf_content) as Record<string, unknown>;

  // A fixed creation date makes every copy of an invoice the same file.
  return await renderPdf({
    ...content,
    info: { ...(content.info as Record<string, unknown>), creationDate: new Date(invoice.created_at) },
  });
}
