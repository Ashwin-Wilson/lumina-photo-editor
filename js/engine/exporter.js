/**
 * Lumina Photo Editor - Client-Side Exporter
 * Supports PNG, JPEG, JPG, WEBP, and pure client-side PDF export.
 */

export class Exporter {
  constructor() {
    this.format = 'jpeg'; // 'jpeg', 'jpg', 'png', 'webp', 'pdf'
    this.quality = 0.92;   // 0.1 to 1.0
    this.scale = 1.0;      // 0.5, 0.75, 1.0, 2.0
    this.customWidth = 0;
    this.customHeight = 0;
    this.filename = 'lumina-edit';
  }

  /**
   * Resizes canvas to target export dimensions
   */
  prepareExportCanvas(sourceCanvas) {
    let targetW = Math.round(sourceCanvas.width * this.scale);
    let targetH = Math.round(sourceCanvas.height * this.scale);

    if (this.customWidth > 0 && this.customHeight > 0) {
      targetW = this.customWidth;
      targetH = this.customHeight;
    }

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = targetW;
    exportCanvas.height = targetH;
    const ctx = exportCanvas.getContext('2d');

    // Use high quality image smoothing
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sourceCanvas, 0, 0, targetW, targetH);

    return exportCanvas;
  }

  /**
   * Estimates approximate file size in KB/MB
   */
  async estimateSize(sourceCanvas) {
    const canvas = this.prepareExportCanvas(sourceCanvas);
    let mimeType = 'image/jpeg';
    if (this.format === 'png') mimeType = 'image/png';
    else if (this.format === 'webp') mimeType = 'image/webp';

    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        if (!blob) {
          resolve('Unknown');
          return;
        }
        let sizeInBytes = blob.size;
        if (this.format === 'pdf') {
          // PDF overhead is ~1-2 KB on top of the JPEG stream
          sizeInBytes += 1500;
        }
        if (sizeInBytes < 1024 * 1024) {
          resolve(`${(sizeInBytes / 1024).toFixed(1)} KB`);
        } else {
          resolve(`${(sizeInBytes / (1024 * 1024)).toFixed(2)} MB`);
        }
      }, mimeType, this.quality);
    });
  }

  /**
   * Main export method: downloads the file directly in user browser
   */
  async export(sourceCanvas, filename = 'lumina-edit') {
    const canvas = this.prepareExportCanvas(sourceCanvas);
    const cleanName = filename.replace(/\.[^/.]+$/, '') || 'lumina-edit';

    if (this.format === 'pdf') {
      await this.exportPDF(canvas, cleanName);
    } else {
      let mimeType = 'image/jpeg';
      let extension = 'jpg';

      if (this.format === 'png') {
        mimeType = 'image/png';
        extension = 'png';
      } else if (this.format === 'webp') {
        mimeType = 'image/webp';
        extension = 'webp';
      } else if (this.format === 'jpeg') {
        mimeType = 'image/jpeg';
        extension = 'jpeg';
      }

      canvas.toBlob((blob) => {
        if (!blob) return;
        this.downloadBlob(blob, `${cleanName}.${extension}`);
      }, mimeType, this.quality);
    }
  }

  /**
   * Pure Client-Side PDF Generator
   * Encapsulates the high-res image directly in a valid PDF 1.4 document stream.
   * Completely offline, zero dependencies!
   */
  async exportPDF(canvas, filename) {
    return new Promise((resolve) => {
      // Convert canvas to JPEG data URL
      const dataUrl = canvas.toDataURL('image/jpeg', this.quality);
      const base64Data = dataUrl.split(',')[1];
      const binaryString = atob(base64Data);
      const imageBytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        imageBytes[i] = binaryString.charCodeAt(i);
      }

      const imgW = canvas.width;
      const imgH = canvas.height;

      // Standard A4 or fit-to-image points (72 points per inch)
      // Fit within standard letter/A4 page with nice margins
      const maxPageW = 595.28; // A4 width in pt
      const maxPageH = 841.89; // A4 height in pt
      const margin = 20;

      let drawW = maxPageW - margin * 2;
      let drawH = (imgH / imgW) * drawW;

      if (drawH > maxPageH - margin * 2) {
        drawH = maxPageH - margin * 2;
        drawW = (imgW / imgH) * drawH;
      }

      const pageW = maxPageW;
      const pageH = maxPageH;
      const posX = (pageW - drawW) * 0.5;
      const posY = (pageH - drawH) * 0.5;

      // Build PDF Objects
      const pdfParts = [];
      const offsets = [];

      const addPart = (str) => {
        const encoder = new TextEncoder();
        const bytes = encoder.encode(str);
        pdfParts.push(bytes);
      };

      const addBinary = (uint8) => {
        pdfParts.push(uint8);
      };

      let currentOffset = 0;
      const recordOffset = () => {
        let total = 0;
        for (const p of pdfParts) total += p.byteLength;
        offsets.push(total);
      };

      // Header
      addPart('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

      // Obj 1: Catalog
      recordOffset();
      addPart('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

      // Obj 2: Pages
      recordOffset();
      addPart('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

      // Obj 3: Page
      recordOffset();
      addPart(
        `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] /Contents 4 0 R /Resources << /XObject << /Im1 5 0 R >> >> >>\nendobj\n`
      );

      // Obj 4: Content Stream
      recordOffset();
      const streamContent = `q\n${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${posX.toFixed(2)} ${posY.toFixed(2)} cm\n/Im1 Do\nQ\n`;
      addPart(`4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}endstream\nendobj\n`);

      // Obj 5: Image XObject
      recordOffset();
      const imageHeader = `5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imageBytes.byteLength} >>\nstream\n`;
      addPart(imageHeader);
      addBinary(imageBytes);
      addPart('\nendstream\nendobj\n');

      // XRef Table
      const xrefOffset = (() => {
        let total = 0;
        for (const p of pdfParts) total += p.byteLength;
        return total;
      })();

      let xref = `xref\n0 6\n0000000000 65535 f \n`;
      for (let i = 0; i < 5; i++) {
        const off = String(offsets[i]).padStart(10, '0');
        xref += `${off} 00000 n \n`;
      }

      xref += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
      addPart(xref);

      // Create PDF Blob
      const pdfBlob = new Blob(pdfParts, { type: 'application/pdf' });
      this.downloadBlob(pdfBlob, `${filename}.pdf`);
      resolve();
    });
  }

  downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
}
