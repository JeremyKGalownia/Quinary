#!/usr/bin/env python3
"""Regenerates index.svg from index.html. Run after every change to index.html:

    python3 build-svg.py
"""
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent

HEAD = '<?xml version=\'1.0\' encoding=\'UTF-8\'?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xhtml="http://www.w3.org/1999/xhtml" width="100%" height="100%" style="position:fixed;inset:0;width:100vw;height:100dvh;display:block;overflow:hidden;background:var(--bg,#000)">\n  <title>Quinary - Infinite Wordle</title>\n  <script><![CDATA[(function () {\n  let stored;\n  try {\n    stored = JSON.parse(localStorage.getItem("quinary_theme"))?.mode;\n  } catch {}\n  document.documentElement.dataset.theme = ["light", "dark"].includes(stored)\n    ? stored\n    : matchMedia("(prefers-color-scheme: light)").matches\n      ? "light"\n      : "dark";\n\n  const [page, query = ""] = location.hash.slice(2).split("?");\n  const params = new URLSearchParams(query);\n  const mode = params.get("mode");\n\n  if (page) {\n    if (\n      !["play", "settings", "statistics"].includes(page) ||\n      (page === "play" && !["daily", "infinite"].includes(mode))\n    ) {\n      location.replace(location.pathname + location.search);\n      return;\n    }\n    document.documentElement.dataset.page = page;\n  } else {\n    document.documentElement.dataset.page = "";\n  }\n})();]]></script>\n  '

TAIL = '  </foreignObject>\n  <script><![CDATA[(function () {\n  const XHTML_NS = "http://www.w3.org/1999/xhtml";\n  const body = document.getElementsByTagNameNS(XHTML_NS, "body")[0];\n\n  if (!body) {\n    console.error("Quinary could not initialize: XHTML body is missing.");\n    return;\n  }\n\n  const head = document.createElementNS(XHTML_NS, "head");\n  body.prepend(head);\n\n  Object.defineProperties(document, {\n    head: { configurable: true, get: () => head },\n    body: { configurable: true, get: () => body },\n    createElement: {\n      configurable: true,\n      writable: true,\n      value: (tagName, options) => document.createElementNS(XHTML_NS, tagName, options),\n    },\n  });\n\n  function loadApp() {\n    const script = document.createElementNS(XHTML_NS, "script");\n    script.type = "module";\n    script.src = "./app.js";\n    body.appendChild(script);\n  }\n\n  if (document.readyState === "complete") loadApp();\n  else window.addEventListener("load", loadApp, { once: true });\n})();]]></script>\n</svg>\n'


def between(text, start, end):
    i = text.index(start) + len(start)
    return text[i : text.index(end, i)]


def drop_scripts(text):
    return re.sub(r"<script\b[^>]*>.*?</script>", "", text, flags=re.S)


def xhtmlify(text):
    # Give bare boolean attributes (data-link, checked, ...) a value so the markup is valid XML.
    def fix_tag(match):
        tag = match.group(0)
        if tag.startswith(("<!--", "</")):
            return tag
        def attr(m):
            if m.group(1):
                return m.group(1)
            return m.group(2) + m.group(3) + '=""'

        name, rest = re.match(r"(<[^\s>/]+)(.*)", tag, flags=re.S).groups()
        return name + re.sub(r"""("[^"]*"|'[^']*')|(\s)([a-zA-Z_:][-\w:.]*)(?=\s|/?>)(?!\s*=)""", attr, rest)

    text = re.sub(r"<!--.*?-->|<[a-zA-Z][^>]*>", fix_tag, text, flags=re.S)
    return text


def main():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    head = drop_scripts(between(html, "<head>", "</head>"))
    body = drop_scripts(between(html, "<body>", "</body>"))
    head = re.sub(r"<!--.*?-->", "", head, flags=re.S)

    inner = xhtmlify(head.strip() + "\n" + body.strip())
    svg = HEAD + '<foreignObject x="0" y="0" width="100%" height="100%">\n    <body xmlns="http://www.w3.org/1999/xhtml">\n' + inner + "\n    </body>\n" + TAIL

    try:
        ET.fromstring(svg.encode("utf-8"))
    except ET.ParseError as error:
        line = svg.split("\n")[error.position[0] - 1]
        sys.exit(f"Generated SVG is not valid XML: {error}\n{line.strip()[:200]}")

    (ROOT / "index.svg").write_text(svg, encoding="utf-8")
    print(f"Wrote index.svg ({len(svg)} bytes)")


if __name__ == "__main__":
    main()
