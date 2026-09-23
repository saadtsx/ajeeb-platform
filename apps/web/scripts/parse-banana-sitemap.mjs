import { readFileSync, writeFileSync } from "fs";

const xml = readFileSync(
  "C:/Users/Umer Solanki/AppData/Local/Temp/banana-sitemap-2.xml",
  "utf8"
);

const blocks = xml.split(/<url>/).slice(1);
const products = [];
for (const block of blocks) {
  const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1];
  if (!loc || !/\/p\d+/.test(loc) || !loc.includes("/en/")) continue;
  const id = loc.match(/\/p(\d+)/)?.[1];
  const slug = loc.split("/").slice(-2, -1)[0] || "";
  const images = [...block.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)].map(
    (m) => m[1]
  );
  products.push({
    id,
    url: loc,
    slug,
    nameGuess: slug.replace(/-/g, " "),
    image: images[0] || null,
    images,
  });
}

writeFileSync(
  "C:/Users/Umer Solanki/Downloads/ajeeb-banana-sitemap-products.json",
  JSON.stringify({ count: products.length, products }, null, 2)
);

const withImg = products.filter((p) => p.image).length;
console.log(
  JSON.stringify(
    {
      count: products.length,
      withImg,
      sample: products.slice(0, 5),
    },
    null,
    2
  )
);
