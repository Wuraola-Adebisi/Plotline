import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const outputPath = join("dist", "contact", "index.html");
const canonicalUrl = "https://www.tryplotlinestudio.com/contact/";
const title = "Contact Plotline — Product support and enquiries";
const description = "Contact the Plotline team for product questions, feedback, bug reports and other enquiries. Email contact@tryplotlinestudio.com.";
const email = "contact@tryplotlinestudio.com";

let html = await readFile(join("dist", "index.html"), "utf8");

function replaceMeta(selector, replacement) {
  const pattern = new RegExp("<meta\\\\s+[^>]*" + selector + "[^>]*>", "i");
  if (!pattern.test(html)) throw new Error("Could not find metadata tag: " + selector);
  html = html.replace(pattern, replacement);
}

html = html.replace(/<title>[^<]*<\\/title>/i, "<title>" + title + "</title>");
replaceMeta('name="description"', '<meta name="description" content="' + description + '" />');
replaceMeta('name="robots"', '<meta name="robots" content="index, follow, max-image-preview:large" />');
replaceMeta('property="og:title"', '<meta property="og:title" content="' + title + '" />');
replaceMeta('property="og:description"', '<meta property="og:description" content="' + description + '" />');
replaceMeta('property="og:url"', '<meta property="og:url" content="' + canonicalUrl + '" />');
replaceMeta('name="twitter:title"', '<meta name="twitter:title" content="' + title + '" />');
replaceMeta('name="twitter:description"', '<meta name="twitter:description" content="' + description + '" />');
html = html.replace(/<link rel="canonical" href="[^"]*"\\s*\\/>/i, '<link rel="canonical" href="' + canonicalUrl + '" />');

const contactSchema = {
  "@context": "https://schema.org",
  "@type": "ContactPage",
  name: "Contact Plotline",
  url: canonicalUrl,
  description,
  mainEntity: {
    "@type": "Organization",
    name: "Plotline",
    url: "https://www.tryplotlinestudio.com/",
    email,
  },
};
html = html.replace(
  /<script type="application\\/ld\\+json">[\\s\\S]*?<\\/script>/i,
  '<script type="application/ld+json>\\n      ' + JSON.stringify(contactSchema, null, 2).replaceAll("\\n", "\\n      ") + '\\n    </script>',
);

const fallback = '<main class="px-section py-[48px] md:py-[72px] min-h-[calc(100vh_-_140px)]">' +
  '<a href="/" class="inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-4">← Back home</a>' +
  '<section class="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(280px,.72fr)] lg:items-end lg:gap-16">' +
    '<div><span class="inline-flex border-2 border-ink bg-lime px-3 py-1.5 text-xs font-bold uppercase tracking-[.1em]">Get in touch</span>' +
    '<h1 class="mt-6 max-w-[11ch] font-display text-[length:clamp(40px,6.5vw,84px)] font-extrabold leading-[.96] tracking-[-.05em]">Let\\'s talk about Plotline.</h1>' +
    '<p class="mt-6 max-w-[52ch] text-lg leading-relaxed text-ink/75">Have a question, spotted something that needs fixing, or want to share an idea? Send us an email. We read product feedback and enquiries at the address below.</p></div>' +
    '<div class="border-2 border-ink bg-orange p-6 sm:p-8"><span class="text-sm font-semibold">Email Plotline</span>' +
    '<a href="mailto:' + email + '?subject=Plotline%20enquiry" class="mt-3 block break-all font-display text-[clamp(22px,3vw,32px)] font-bold leading-tight tracking-[-.04em] underline decoration-2 underline-offset-4">' + email + '</a>' +
    '<a href="mailto:' + email + '?subject=Plotline%20enquiry" class="mt-7 inline-flex min-h-12 w-full items-center justify-center border-2 border-ink bg-ink px-[18px] font-bold text-cream">Send an email →</a></div>' +
  '</section><section class="mt-16 grid grid-cols-1 gap-6 border-t-2 border-ink pt-8 md:grid-cols-2 md:gap-12">' +
    '<div><h2 class="font-display text-2xl font-bold tracking-[-.03em]">What can you contact us about?</h2><ul class="mt-5 space-y-3 text-ink/80">' +
    '<li class="border-b border-line pb-3">Questions about using Plotline</li><li class="border-b border-line pb-3">Bug reports and technical issues</li>' +
    '<li class="border-b border-line pb-3">Product feedback and feature ideas</li><li class="border-b border-line pb-3">Partnerships and other enquiries</li></ul></div>' +
    '<div class="bg-paper p-6 sm:p-8"><h2 class="font-display text-2xl font-bold tracking-[-.03em]">Help us understand the issue</h2>' +
    '<p class="mt-4 leading-relaxed text-ink/75">If you are reporting a problem, include what you were trying to do, what happened instead, and the browser or device you were using. Screenshots can help. Please do not email passwords or sensitive personal information.</p>' +
    '<p class="mt-5 text-sm text-ink/65">Plot data is stored in your browser. We cannot access your saved plots, so include only the details needed to explain the issue.</p></div>' +
  '</section></main>';
html = html.replace('<div id="root"></div>', '<div id="root">' + fallback + '</div>');

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, html);
console.log("Generated crawler-ready contact page at " + outputPath);
