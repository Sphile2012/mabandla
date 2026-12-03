declare module 'pdf-parse' {
  import type { Buffer } from 'node:buffer';

  interface PdfParseResult {
    text: string;
    numpages: number;
  }

  function pdfParse(buffer: Buffer): Promise<PdfParseResult>;
  export default pdfParse;
}
