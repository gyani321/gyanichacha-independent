// Canvas uses the browser's shaping engine for Devanagari. No transcript or network service.
export async function downloadReport(root: HTMLElement) {
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1240;
  canvas.height = 1754;
  const g = canvas.getContext("2d");
  if (!g) throw Error("Canvas unavailable");
  const font = '"Inter Variable","Noto Sans Devanagari Variable",sans-serif';
  const images: Uint8Array[] = [];
  let y = 0;
  const save = () =>
    images.push(
      Uint8Array.from(atob(canvas.toDataURL("image/jpeg", 0.94).split(",")[1]), (v) =>
        v.charCodeAt(0),
      ),
    );
  function page() {
    g!.fillStyle = "white";
    g!.fillRect(0, 0, 1240, 1754);
    g!.fillStyle = "#193629";
    g!.fillRect(0, 0, 1240, 116);
    g!.fillStyle = "white";
    g!.font = "bold 44px " + font;
    g!.fillText("GyaniChacha", 74, 74);
    g!.font = "24px " + font;
    g!.fillText(String(images.length + 1), 1140, 73);
    y = 178;
  }
  page();
  for (const item of root.querySelectorAll<HTMLElement>(
    "h1,h2,h3,p,tr,dl>div,section>div.space-y-1",
  )) {
    const title = item.tagName.startsWith("H");
    const raw = (
      item.tagName === "TR"
        ? Array.from(item.children, (cell) => cell.textContent?.trim()).join("   ·   ")
        : item.innerText
    )
      .trim()
      .replace(/\s+/g, " ");
    if (!raw) continue;
    const size = title ? 32 : 25;
    const style = (title ? "bold " : "") + size + "px " + font;
    g.font = style;
    if (title && y > 1530) {
      save();
      page();
      g.font = style;
    }
    if (title) y += 15;
    const line = (s: string) => {
      if (y > 1640) {
        save();
        page();
      }
      g.font = style;
      g.fillStyle = title ? "#193629" : "#191c18";
      g.fillText(s, 74, y, 1090);
      y += size + 15;
    };
    let text = "";
    for (const word of raw.split(" ")) {
      if (text && g.measureText(text + " " + word).width > 1090) {
        line(text);
        text = "";
      }
      text += (text ? " " : "") + word;
    }
    line(text);
    const bar = item.querySelector<HTMLElement>('[aria-hidden="true"] > div');
    if (bar) {
      g.fillStyle = "#e4e8d9";
      g.fillRect(74, y - 24, 1090, 7);
      g.fillStyle = "#193629";
      g.fillRect(74, y - 24, 10.9 * parseFloat(bar.style.width), 7);
      // Reserve space below the bar for the next line's Devanagari headline.
      y += 25;
    }
  }
  save();
  const parts: BlobPart[] = [],
    offsets = [0];
  let length = 0;
  function add(value: string | Uint8Array) {
    const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
    parts.push(bytes.slice().buffer);
    length += bytes.length;
  }
  const object = (n: number, content: string) => {
    offsets[n] = length;
    add(n + " 0 obj\n" + content + "\nendobj\n");
  };
  add("%PDF-1.4\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(
    2,
    "<< /Type /Pages /Count " +
      images.length +
      " /Kids [" +
      images.map((_, i) => 3 + i * 3 + " 0 R").join(" ") +
      "] >>",
  );
  images.forEach((bytes, i) => {
    const n = 3 + i * 3;
    object(
      n,
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Image " +
        (n + 2) +
        " 0 R >> >> /Contents " +
        (n + 1) +
        " 0 R >>",
    );
    const stream = "q 595 0 0 842 0 0 cm /Image Do Q\n";
    object(n + 1, "<< /Length " + stream.length + " >>\nstream\n" + stream + "endstream");
    offsets[n + 2] = length;
    add(
      n +
        2 +
        " 0 obj\n<< /Type /XObject /Subtype /Image /Width 1240 /Height 1754 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " +
        bytes.length +
        " >>\nstream\n",
    );
    add(bytes);
    add("\nendstream\nendobj\n");
  });
  const start = length;
  add(
    "xref\n0 " +
      offsets.length +
      "\n0000000000 65535 f \n" +
      offsets
        .slice(1)
        .map((o) => String(o).padStart(10, "0") + " 00000 n \n")
        .join("") +
      "trailer\n<< /Size " +
      offsets.length +
      " /Root 1 0 R >>\nstartxref\n" +
      start +
      "\n%%EOF\n",
  );
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(parts, { type: "application/pdf" }));
  link.download = "GyaniChacha-progress.pdf";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
