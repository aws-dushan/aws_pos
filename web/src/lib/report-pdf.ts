import type { jsPDF } from "jspdf";
import type { ReceiptLine } from "@/lib/device";
import { save } from "@/lib/export";

/*
 * A report's lines (a Z report as it shows on screen) saved as a PDF: receipt width, monospace, dashed rules, bold totals,
 * one long page. Pictures (the logo) are left out; characters the PDF's built-in font can't show become their nearest plain ones.
 */

const WIDTH = 80, MARGIN = 4, INNER = WIDTH - 2 * MARGIN; // mm
const MM_PER_PT = 0.3528;
const sizeOf = (l: ReceiptLine) => (l.size === "large" ? 11 : l.size === "small" ? 7 : 8.5);
const lineHeight = (pt: number) => pt * MM_PER_PT * 1.4;

// The built-in Courier knows Latin-1 and a few more (– — ‘ ’ “ ” • … €); anything else would print as junk.
const plain = (s: string) => s
  .replace(/−/g, "-").replace(/→/g, "->").replace(/←/g, "<-").replace(/[✓✔]/g, "v").replace(/[\u2009\u202f]/g, " ")
  .replace(/[^\x00-\xff–—‘’“”•…€]/g, "?");

/** Lays the lines out from the top; draws them when `draw`, and returns how far down they reach (mm). */
function layout(doc: jsPDF, lines: ReceiptLine[], draw: boolean): number {
  let y = MARGIN;
  for (const l of lines) {
    if (l.rule) {
      y += 1.6;
      if (draw) {
        doc.setLineWidth(0.2);
        doc.setLineDashPattern(l.solid ? [] : [1, 0.8], 0);
        doc.line(MARGIN, y, WIDTH - MARGIN, y);
        doc.setLineDashPattern([], 0);
      }
      y += 1.6;
      continue;
    }
    if (l.image || (!l.text && !l.right && !l.mid)) { if (!l.image) y += lineHeight(sizeOf(l)); continue; }

    const pt = sizeOf(l), lh = lineHeight(pt);
    doc.setFont("courier", l.bold || l.invert ? "bold" : "normal");
    doc.setFontSize(pt);
    const right = l.right != null ? plain(l.right) : null;
    const rightW = right ? doc.getTextWidth(right) + 3 : 0;
    const text = plain(l.text ?? "");
    const rows: string[] = text ? doc.splitTextToSize(text, l.align === "center" || l.align === "right" ? INNER : INNER - rightW) : [""];
    const h = rows.length * lh;

    if (draw) {
      if (l.invert) { doc.setFillColor(0, 0, 0); doc.rect(MARGIN - 1, y, INNER + 2, h + 0.6, "F"); doc.setTextColor(255, 255, 255); }
      rows.forEach((r, i) => {
        const base = y + lh * (i + 0.78);
        if (l.align === "center") doc.text(r, WIDTH / 2, base, { align: "center" });
        else if (l.align === "right") doc.text(r, WIDTH - MARGIN, base, { align: "right" });
        else doc.text(r, MARGIN, base);
      });
      if (l.mid) doc.text(plain(l.mid), WIDTH / 2, y + lh * 0.78, { align: "center" });
      if (right) doc.text(right, WIDTH - MARGIN, y + lh * 0.78, { align: "right" });
      doc.setTextColor(0, 0, 0);
    }
    y += h;
  }
  return y + MARGIN;
}

/** Saves the lines as `name`.pdf (a straight download, no print dialog). */
export async function downloadReportPdf(lines: ReceiptLine[], name: string) {
  const { jsPDF } = await import("jspdf");
  const measure = new jsPDF({ unit: "mm", format: [WIDTH, 1000] });
  const height = Math.max(WIDTH + 1, layout(measure, lines, false));
  const doc = new jsPDF({ unit: "mm", format: [WIDTH, height], orientation: "portrait" });
  doc.setProperties({ title: name });
  layout(doc, lines, true);
  save(doc.output("blob"), `${name.replace(/[\\/:*?"<>|]/g, "-")}.pdf`);
}
