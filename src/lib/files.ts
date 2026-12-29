const MAX_BYTES = 10 * 1024 * 1024;
export const ACCEPTED = ".txt,.md,.docx,.pdf";

const clean = (value: string) => value.replace(/\u00a0/g, " ").replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim();

async function readDocx(file: File) {
  const { unzipSync, strFromU8 } = await import("fflate");
  let part: Uint8Array | undefined;
  try {
    part = unzipSync(new Uint8Array(await file.arrayBuffer()), { filter: (entry) => entry.name === "word/document.xml" && entry.originalSize < 40 * 1024 * 1024 })["word/document.xml"];
  } catch {
    part = undefined;
  }
  if (!part) throw new Error("This Word file could not be read. Save it again as .docx, or export it as .txt.");
  const xml = new DOMParser().parseFromString(strFromU8(part), "text/xml");
  return [...xml.getElementsByTagName("w:p")]
    .map((paragraph) =>
      [...paragraph.getElementsByTagName("*")]
        .map((node) => (node.tagName === "w:t" ? node.textContent : node.tagName === "w:br" ? "\n" : node.tagName === "w:tab" ? " " : ""))
        .join(""),
    )
    .join("\n");
}

async function readPdf(file: File) {
  const [pdfjs, worker] = await Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  let pdf;
  try {
    pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  } catch {
    throw new Error("This PDF could not be opened. If it has a password, remove it and try again.");
  }
  const lines: string[] = [];
  for (let number = 1; number <= pdf.numPages; number += 1) {
    const { items } = await (await pdf.getPage(number)).getTextContent();
    let y: number | null = null;
    let row = "";
    const flush = () => {
      const text = row.trim();
      // Skips page numbers.
      if (text && !/^\d+$/.test(text)) lines.push(text);
      row = "";
    };
    for (const item of items) {
      if (!("str" in item)) continue;
      const nextY = item.transform[5] as number;
      const size = Math.abs(item.transform[3] as number) || 12;
      if (y !== null && Math.abs(nextY - y) > size * 0.4) {
        flush();
        if (Math.abs(nextY - y) > size * 1.6) lines.push("");
      }
      row += item.str;
      y = nextY;
    }
    flush();
  }
  const text = lines.join("\n");
  if (text.replace(/\s/g, "").length < 40) throw new Error("This PDF has no text in it, so it is probably a scan. Paste the text instead.");
  return text;
}

/** Turns a proposal into plain text in the browser. The file itself is never uploaded. */
export async function readTextFile(file: File): Promise<string> {
  if (file.size > MAX_BYTES) throw new Error("This file is over 10 MB. Paste the text instead and try again.");
  const type = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (type === "pdf") return clean(await readPdf(file));
  if (type === "docx") return clean(await readDocx(file));
  if (["txt", "md"].includes(type)) return clean(await file.text());
  throw new Error("Plotline reads .pdf, .docx, .txt and .md files.");
}
