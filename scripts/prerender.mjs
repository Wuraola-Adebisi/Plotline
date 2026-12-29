import { mkdir, readFile, writeFile } from "node:fs/promises";

// Writes a copy of index.html for each public page with its own title, description and address,
// so search engines and link previews are right before any JavaScript runs.
const site = (process.env.VITE_SITE_URL || "https://www.tryplotlinestudio.com").replace(/\/$/, "");
const pages = [
  ["sample", "Sample project | Plotline", "Open a website project that is running late, mark work as received and see which dates move."],
  ["contact", "Contact Plotline", "Email the Plotline team about a project, a bug or testing the product."],
  ["privacy", "Privacy | Plotline", "What Plotline stores, who can see it and how to delete it."],
  ["terms", "Terms | Plotline", "The terms for using Plotline."],
];
const base = (await readFile("dist/index.html", "utf8")).replaceAll("https://www.tryplotlinestudio.com", site);
await writeFile("dist/index.html", base);

for (const [path, title, description] of pages) {
  const html = base
    .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${description}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${title}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${description}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${site}/${path}`)
    .replace(/(<link rel="canonical" href=")[^"]*/, `$1${site}/${path}`);
  await mkdir(`dist/${path}`, { recursive: true });
  await writeFile(`dist/${path}/index.html`, html);
}
console.log(`Wrote page tags for ${pages.length} pages`);
