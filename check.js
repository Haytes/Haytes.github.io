#!/usr/bin/env node
// Checks the site for broken internal references before it is published.
//   node check.js           offline checks only
//   node check.js --links   also asks every external link whether it still works
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const root = __dirname;
const checkLinks = process.argv.includes("--links");
const problems = [];
const notes = [];

const read = (name) => fs.readFileSync(path.join(root, name), "utf8");
const exists = (name) => fs.existsSync(path.join(root, name));
const unique = (list) => Array.from(new Set(list));
const matches = (text, re, group) => Array.from(text.matchAll(re), (m) => m[group]);

// --- which address the site is served at ---------------------------------------
// With a CNAME file, GitHub Pages serves the site at https://<domain>/.
// Without one, it is the address in the page's own canonical link.
const cname = exists("CNAME") ? read("CNAME").trim() : "";
const site = cname ? "https://" + cname + "/" : "";

// Only addresses whose host is github.io (a repository link on github.com can
// also contain "github.io" in its path).
const githubPagesAddress = /https?:\/\/[a-z0-9-]+\.github\.io(?:[^\s"'<>)]*)?/gi;

function checkAddress(name, html) {
  if (!site) {
    for (const [label, url] of [
      ["canonical link", matches(html, /<link rel="canonical" href="([^"]+)"/g, 1)[0]],
      ["og:url", matches(html, /<meta property="og:url" content="([^"]+)"/g, 1)[0]],
    ]) {
      if (url && !/^https:\/\/[^/]+\/$/.test(url)) {
        problems.push(name + ": " + label + " should be a plain https address ending in a slash, found " + url);
      }
    }
    return;
  }

  const canonical = matches(html, /<link rel="canonical" href="([^"]+)"/g, 1)[0];
  if (canonical !== site) problems.push(name + ": the canonical link should be " + site + ", found " + canonical);
  const ogUrl = matches(html, /<meta property="og:url" content="([^"]+)"/g, 1)[0];
  if (ogUrl !== site) problems.push(name + ": og:url should be " + site + ", found " + ogUrl);
}

function checkOldAddresses() {
  if (!site) return;
  // Once the site has its own domain, every address it hands out should use it:
  // the github.io address still redirects, but previews and links should not lean on that.
  for (const name of ["index.html", "scripts.js", "404.html", "robots.txt", "sitemap.xml"]) {
    if (!exists(name)) continue;
    for (const url of unique(matches(read(name), githubPagesAddress, 0))) {
      problems.push(name + " still hands out the old address " + url);
    }
  }
}

// --- search-engine files and structured data ------------------------------------
// Both are read by machines, so a mistake in them is invisible on the page.
function checkStructuredData(name, html) {
  for (const block of matches(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, 1)) {
    let data;
    try {
      data = JSON.parse(block);
    } catch (error) {
      problems.push(name + ": the structured data is not valid JSON (" + error.message + ")");
      continue;
    }
    if (site && data.url && data.url !== site) {
      problems.push(name + ": the structured data gives the address " + data.url + " instead of " + site);
    }
  }
}

function checkSitemap() {
  if (exists("sitemap.xml")) {
    const listed = matches(read("sitemap.xml"), /<loc>([^<]+)<\/loc>/g, 1);
    if (!listed.length) problems.push("sitemap.xml lists no address");
    for (const url of listed) {
      if (site && !url.startsWith(site)) problems.push("sitemap.xml lists " + url + ", which is outside " + site);
      // Every listed address has to lead to a page that exists.
      const file = decodeURIComponent(url.replace(/^https?:\/\/[^/]+/, "").split(/[?#]/)[0]).replace(/^\//, "") || "index.html";
      if (!exists(file)) problems.push("sitemap.xml lists " + url + ", but there is no " + file);
    }
  }
  if (site && exists("robots.txt") && !read("robots.txt").includes("Sitemap: " + site + "sitemap.xml")) {
    problems.push("robots.txt should name the sitemap as " + site + "sitemap.xml");
  }
}

// --- index.html ------------------------------------------------------------------
function checkHtml(name, html, stripLeadingSlash, isHome) {
  const required = [
    [/<html [^>]*lang="[^"]+"/, 'a language on the <html> element'],
    [/<title>[^<]+<\/title>/, "a title"],
    [/<meta name="viewport" content="[^"]+"/, "a viewport setting"],
  ];
  // Search engines only list the home page, so only it needs a description.
  if (isHome) required.push([/<meta name="description" content="[^"]+"/, "a description"]);
  for (const [re, what] of required) {
    if (!re.test(html)) problems.push(name + " is missing " + what);
  }

  // Every local file the page points at has to exist.
  const local = unique(
    matches(html, /\b(?:src|href)="([^"]+)"/g, 1).filter(
      (url) => !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url)
    )
  );
  for (const url of local) {
    const file = decodeURIComponent((stripLeadingSlash ? url.replace(/^\//, "") : url).split(/[?#]/)[0]);
    if (file && !exists(file)) problems.push(name + " points at " + url + ", which does not exist");
  }

  // Fragment links need a target, and ids have to be unique.
  const ids = matches(html, /\bid="([^"]+)"/g, 1);
  for (const id of unique(ids)) {
    if (ids.filter((other) => other === id).length > 1) problems.push(name + ' uses id "' + id + '" more than once');
  }
  for (const hash of unique(matches(html, /\bhref="#([^"]+)"/g, 1))) {
    if (!ids.includes(hash)) problems.push(name + ' links to #' + hash + ", which does not exist");
  }

  // Images need alternative text (an empty alt is fine for decorative ones).
  for (const tag of matches(html, /<img\b[^>]*>/g, 0)) {
    if (!/\balt="[^"]*"/.test(tag)) problems.push(name + " has an image without alt text: " + tag.slice(0, 70));
  }

  // External links: https only, and a new tab must not leak the opener.
  const external = unique(matches(html, /\bhref="(https?:\/\/[^"]+)"/g, 1));
  for (const url of external) {
    if (!url.startsWith("https://")) problems.push(name + " links to a non-https address: " + url);
  }
  for (const tag of matches(html, /<a\b[^>]*target="_blank"[^>]*>/g, 0)) {
    if (!/rel="[^"]*\bnoopener\b/.test(tag)) problems.push(name + ' opens a link in a new tab without rel="noopener": ' + tag.slice(0, 70));
  }
  return external;
}

// Pixel size of a JPEG or PNG file, read from its header (null otherwise).
function imageSize(file) {
  const bytes = fs.readFileSync(path.join(root, file));
  if (bytes[0] === 0x89 && bytes[1] === 0x50) {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let at = 2;
    while (at + 9 <= bytes.length && bytes[at] === 0xff) {
      const marker = bytes[at + 1];
      const length = bytes.readUInt16BE(at + 2);
      // SOF0 to SOF15 carry the size, except four markers that are not SOF.
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { width: bytes.readUInt16BE(at + 7), height: bytes.readUInt16BE(at + 5) };
      }
      at += 2 + length;
    }
  }
  return null;
}

// --- scripts.js --------------------------------------------------------------------
function checkScript(name, html) {
  const js = read(name);
  const walkKeys = matches(js, /^ {4}([a-z][a-z0-9]*): \{\s*$/gm, 1);

  for (const match of js.matchAll(/\bimg:\s*"([^"]+)"([^{}]*?)\}/g)) {
    const image = match[1];
    const rest = match[2];
    if (!exists(image)) {
      problems.push(name + " shows " + image + ", which does not exist");
      continue;
    }
    // The walkthrough box takes a screenshot's shape before the picture has
    // loaded, from the "ratio" written next to it (960 / 600 when there is
    // none). A replaced screenshot has to bring its numbers along.
    const size = imageSize(image);
    if (!size) continue;
    const ratio = /ratio:\s*"(\d+)\s*\/\s*(\d+)"/.exec(rest);
    const written = ratio ? [Number(ratio[1]), Number(ratio[2])] : [960, 600];
    if (written[0] !== size.width || written[1] !== size.height) {
      problems.push(
        name + " gives " + image + " the size " + written.join(" x ") +
        (ratio ? "" : " (none is written, so 960 x 600 is assumed)") +
        ", but the picture is " + size.width + " x " + size.height
      );
    }
  }
  for (const key of unique(matches(html, /\bdata-demo="([^"]+)"/g, 1))) {
    if (!walkKeys.includes(key)) problems.push(name + " has no walkthrough called " + key);
  }
}

// --- run ----------------------------------------------------------------------------
const externalUrls = new Set();
if (exists("index.html")) {
  const html = read("index.html");
  checkAddress("index.html", html);
  checkStructuredData("index.html", html);
  checkScript("scripts.js", html);
  for (const url of checkHtml("index.html", html, false, true)) externalUrls.add(url);
}
// The 404 page is kept out of search engines, so it has no address to check.
if (exists("404.html")) {
  const html = read("404.html");
  if (!/name="robots" content="noindex"/.test(html)) problems.push("404.html should keep search engines out (meta robots noindex)");
  for (const url of checkHtml("404.html", html, true, false)) externalUrls.add(url);
}
checkOldAddresses();
checkSitemap();

const siteFile = cname ? "CNAME (" + cname + ")" : "no CNAME file";
notes.push("site address: " + (site || "none declared") + " — " + siteFile);

// --- external links (only with --links) ---------------------------------------------
async function checkExternalLinks(urls) {
  for (const url of urls) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: { "User-Agent": "link-check" },
      });
      // Some sites refuse scripts rather than the page being gone.
      if (response.status >= 400 && response.status !== 999) {
        problems.push("external link answers " + response.status + ": " + url);
      } else if (response.status === 999 || response.status >= 300) {
        notes.push("could not check (" + response.status + "): " + url);
      }
    } catch (error) {
      notes.push("could not check (" + (error.name === "AbortError" ? "timeout" : "no connection") + "): " + url);
    } finally {
      clearTimeout(timer);
    }
  }
}

(async () => {
  const urls = Array.from(externalUrls);
  if (checkLinks) {
    await checkExternalLinks(urls);
  } else {
    notes.push(urls.length + " external link" + (urls.length === 1 ? "" : "s") + " not checked (add --links to check them)");
  }

  for (const note of notes) console.log("note: " + note);
  if (problems.length) {
    for (const problem of problems) console.log("PROBLEM: " + problem);
    console.log(problems.length + " problem" + (problems.length === 1 ? "" : "s") + " found.");
    process.exit(1);
  }
  console.log("OK: " + (checkLinks ? "internal references and external links" : "internal references") + " check out.");
})();
