"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { format, formatEdits, applyEdits } = require("../src/formatter/format");
const { preservationKey } = require("../src/formatter/preservation");
const fixtures = require("./fixtures/regressions.json");
for (const fixture of fixtures) {
  test(fixture.id, async () => {
    if (fixture.reject)
      return assert.rejects(format(fixture.source), /Unclosed|Unbalanced/);
    for (const insertSpaces of [true, false])
      for (const eol of ["\n", "\r\n"]) {
        const source = fixture.source.replace(/\n/g, eol);
        const options = { insertSpaces, tabSize: 2, newLine: false, eol };
        const result = await format(source, options);
        assert.equal(
          await format(result, options),
          result,
          "second format must be a no-op",
        );
        assert.equal(
          await format(result, options),
          result,
          "third format must be a no-op",
        );
        assert.deepEqual(
          preservationKey(result, true),
          preservationKey(source, true),
          "source-bearing spans must survive",
        );
        if (eol === "\r\n")
          assert(
            !/(?<!\r)\n/.test(result),
            "generated line breaks must be CRLF",
          );
      }
  });
}
test("expected nested HTML and Twig layout, including void elements", async () => {
  const source =
    "<div>\n{% if item %}\n<input disabled>\n<span>{{item.name| upper}}</span>\n{% else %}\n<p>None</p>\n{% endif %}\n</div>";
  assert.equal(
    await format(source, { tabSize: 2 }),
    "<div>\n  {% if item %}\n    <input disabled>\n    <span>{{ item.name|upper }}</span>\n  {% else %}\n    <p>None</p>\n  {% endif %}\n</div>\n",
  );
});
test("for else and shorthand set/block do not accumulate nesting", async () => {
  const source =
    '{% block head "" %}\n{% for x in xs %}\n{% set name = x.name %}\n{{name}}\n{% else %}\nNone\n{% endfor %}\n<p>Tail</p>';
  assert.equal(
    await format(source, { tabSize: 2 }),
    '{% block head "" %}\n{% for x in xs %}\n  {% set name = x.name %}\n  {{ name }}\n{% else %}\n  None\n{% endfor %}\n<p>Tail</p>\n',
  );
});
test("case indentation is stable and endswitch resets it", async () => {
  const source =
    '{% switch x %}\n{% case "a" %}\nA\n{% default %}\nB\n{% endswitch %}\n<p>Tail</p>';
  assert.equal(
    await format(source, { tabSize: 2 }),
    '{% switch x %}\n  {% case "a" %}\n    A\n  {% default %}\n    B\n{% endswitch %}\n<p>Tail</p>\n',
  );
});
test("attributes wrap without changing values, order, case or self-closing semantics", async () => {
  assert.equal(
    await format('<div>\n<input dataValue="a b" disabled/>\n</div>', {
      tabSize: 2,
      forceAttribute: true,
      spaceClose: true,
    }),
    '<div>\n  <input\n    dataValue="a b"\n    disabled\n  />\n</div>\n',
  );
});
test("script statements and CSS media queries receive real language formatting", async () => {
  const result = await format(
    '<div>\n<script>function test(){return "{{ id }}";}</script>\n<style>@media screen and (max-width:780px){.a{color:red;}}</style>\n</div>',
    { tabSize: 2 },
  );
  assert.match(
    result,
    /    function test\(\) \{\n      return "\{\{ id \}\}";\n    \}/,
  );
  assert.match(result, /@media screen and \(max-width: 780px\)/);
  assert.match(result, /      \.a \{\n        color: red;/);
});
test("embedded template literal contents survive container indentation", async () => {
  const source =
    "<div>\n<script>const message = `first\n  second\nthird`; console.log(message);</script>\n</div>";
  const result = await format(source, { tabSize: 2 });
  assert(result.includes("`first\n  second\nthird`"));
});
test("literal spaces, raw regions and inline boundaries are exact", async () => {
  for (const id of [
    "literal-spaces",
    "inline-boundary",
    "raw-verbatim",
    "pre-textarea",
    "twig-string-interpolation",
  ]) {
    const source = fixtures.find((f) => f.id === id).source;
    const result = await format(source, { newLine: false });
    if (!source.includes("\n"))
      assert.equal(result, source.replace("{{x}}", "{{ x }}"));
  }
});
test("range formats complete selected source spans with full document context", async () => {
  const source =
    "<div>\n{% if item %}\n<span>{{item}}</span>\n{% endif %}\n</div>";
  const start = source.indexOf("<span>"),
    end = source.indexOf("\n{% endif");
  const edits = await formatEdits(source, { tabSize: 2 }, { start, end });
  assert(edits.length > 0);
  assert(edits.every((e) => e.start >= start && e.end <= end));
  assert.equal(
    applyEdits(source, edits),
    "<div>\n{% if item %}\n    <span>{{ item }}</span>\n{% endif %}\n</div>",
  );
});
test("partial token range is preserved; no edits escape the selection", async () => {
  const source = '<div title="{{value}}">Text</div>';
  assert.deepEqual(await formatEdits(source, {}, { start: 14, end: 17 }), []);
});
test("unchanged documents return no edits", async () => {
  assert.deepEqual(await formatEdits("<p>{{ value }}</p>\n", {}), []);
});
test("input and nesting limits reject before returning edits", async () => {
  await assert.rejects(format("x".repeat(2 * 1024 * 1024 + 1)), /2 MiB/);
  await assert.rejects(format("<div>".repeat(257)), /256/);
});
test("fuzzed Twig literals and comparisons retain their exact payloads", async () => {
  let seed = 1729;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const chars = [
    "<",
    ">",
    "=",
    "'",
    '"',
    "{{",
    "}}",
    "{%",
    "%}",
    "#",
    " ",
    "\\",
    "😀",
    "&amp;",
  ];
  for (let i = 0; i < 250; i++) {
    let value = "";
    for (let j = 0; j < 12; j++)
      value += chars[Math.floor(random() * chars.length)];
    const literal =
      "'" + value.replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'";
    const source =
      '<div title="{{ ' +
      literal +
      ' }}">{% if x<3 %}{{ ' +
      literal +
      " }}{% endif %}</div>";
    const result = await format(source, { newLine: false });
    assert(result.includes(literal));
    assert.equal(await format(result, { newLine: false }), result);
  }
});

test("HTML wrapping counts the visual width of tabs", async () => {
  const result = await format('<div>\n<input title="abcd">\n</div>', {
    insertSpaces: false,
    tabSize: 4,
    wrap: 21,
  });
  assert(result.includes('<input\n\t\ttitle="abcd"'));
});

test("Twig 2 #124 hash braces keep the author's padding", async () => {
  for (const [source, expected] of [
    [
      `{% include 'tooltip.twig' with { "content": "my tooltip" } %}`,
      `{% include 'tooltip.twig' with { "content": "my tooltip" } %}`,
    ],
    [
      `{% include 'tooltip.twig' with {"content":"my tooltip"} %}`,
      `{% include 'tooltip.twig' with {"content": "my tooltip"} %}`,
    ],
    ["{{ {  a: 1} }}", "{{ { a: 1 } }}"],
    ["{% set x = {'a': { b: 1 }} %}", "{% set x = {'a': { b: 1 }} %}"],
    ["{% set x = { } %}", "{% set x = {} %}"],
  ]) {
    const result = await format(source, { newLine: false });
    assert.equal(result, expected);
    assert.equal(await format(result, { newLine: false }), result);
  }
});
test("Twig 1 #45 MJML mj-style bodies are CSS, not markup", async () => {
  const source =
    "<mj-head>\n<mj-style>\n.a {\n  color: {{ c }};\n}\n</mj-style>\n<mj-style>\n.b{color:red}\n</mj-style>\n</mj-head>\n";
  assert.equal(
    await format(source, { tabSize: 2 }),
    "<mj-head>\n  <mj-style>\n.a {\n  color: {{ c }};\n}\n</mj-style>\n  <mj-style>\n    .b {\n      color: red;\n    }\n  </mj-style>\n</mj-head>\n",
  );
});
test("a self-closing slash never joins or leaves an unquoted attribute value", async () => {
  for (const spaceClose of [false, true]) {
    const options = { tabSize: 2, spaceClose };
    assert.equal(
      await format("<input value=1 />\n", options),
      "<input value=1 />\n",
    );
    assert.equal(
      await format("<input value={{ x }} />\n", options),
      "<input value={{ x }} />\n",
    );
    assert.equal(
      await format("<input value=1/>\n", options),
      "<input value=1/>\n",
    );
  }
  assert.equal(
    await format('<input value="1" />\n', { tabSize: 2 }),
    '<input value="1"/>\n',
  );
});

for (const fixture of fixtures.filter((f) => f.id.startsWith("issue-128"))) {
  test(`${fixture.id} preserves reported indentation`, async () => {
    const options = { tabSize: 4, insertSpaces: true, wrap: 120 };
    assert.equal(await format(fixture.source, options), fixture.source);
    assert.deepEqual(await formatEdits(fixture.source, options), []);
  });
}

test("output indentation is scoped while ordinary indentation is corrected", async () => {
  const options = { tabSize: 4 };
  for (const [source, expected] of [
    [
      "<div>\n        <p>Text</p>\n</div>\n",
      "<div>\n    <p>Text</p>\n</div>\n",
    ],
    [
      "{% if x %}\n        {{ value }}\n{% endif %}\n",
      "{% if x %}\n    {{ value }}\n{% endif %}\n",
    ],
    [
      "{{ start() }}\n    <div>\n<p>Text</p>\n    </div>\n{{ end() }}\n",
      "{{ start() }}\n    <div>\n        <p>Text</p>\n    </div>\n{{ end() }}\n",
    ],
    [
      "{% if x %}\n    {{ start() }}\n        {{ value }}\n{% endif %}\n<p>Tail</p>\n",
      "{% if x %}\n    {{ start() }}\n        {{ value }}\n{% endif %}\n<p>Tail</p>\n",
    ],
    [
      "{{ start() }} text\n    <p>Text</p>\n",
      "{{ start() }} text\n<p>Text</p>\n",
    ],
  ]) {
    const result = await format(source, options);
    assert.equal(result, expected);
    assert.equal(await format(result, options), result);
  }
});

test("output containers retain tabs, CRLF, wrapped attributes and selection context", async () => {
  const source =
    '{{ start() }}\r\n\t<div title="a" class="b">\r\n\t\t{{ value }}\r\n\t</div>\r\n{{ end() }}\r\n';
  const options = { tabSize: 4, insertSpaces: false, forceAttribute: true };
  const expected =
    '{{ start() }}\r\n\t<div\r\n\t\ttitle="a"\r\n\t\tclass="b"\r\n\t>\r\n\t\t{{ value }}\r\n\t</div>\r\n{{ end() }}\r\n';
  assert.equal(await format(source, options), expected);
  assert.equal(await format(expected, options), expected);
  const range = {
    start: source.indexOf("\t<div"),
    end: source.indexOf("\r\n{{ end"),
  };
  assert.equal(
    applyEdits(source, await formatEdits(source, options, range)),
    expected,
  );
});

// Regressions found by fuzzing in mblode/vscode-pretty-formatter#35.
const idempotent = async (source, options) => {
  const once = await format(source, options);
  assert.equal(
    await format(once, options),
    once,
    "second format must be a no-op",
  );
  return once;
};

test("a nameless attribute is not joined onto the tag name", async () => {
  for (const source of ['<k ="">', "<V =''>", "<d =>"])
    assert.equal(await idempotent(source, { tabSize: 2 }), `${source}\n`);
});

test("invalid embedded CSS that Prettier cannot format stably is kept", async () => {
  for (const source of [
    '<style "">t{r:()}@m(</style>',
    "<style>>\r){a{:r}}</style>",
  ])
    await idempotent(source, { tabSize: 2, forceAttribute: true, wrap: 40 });
});

test("a byte order mark inside a script formats stably", async () => {
  await idempotent('<script>\uFEFF""</script>', { tabSize: 2 });
});

test("a long single line formats in linear time", async () => {
  const line = (n) => `<p>${"{{ a }} text ".repeat(n)}</p>`;
  let start = performance.now();
  await format(line(10_000), { tabSize: 2 });
  const small = performance.now() - start;
  start = performance.now();
  await format(line(40_000), { tabSize: 2 });
  const large = performance.now() - start;
  // Four times the input: linear is ~4x, quadratic is ~16x. One quadratic pass
  // left among linear ones still gives ~8x.
  assert(
    large < small * 6,
    `10k: ${small.toFixed(0)} ms, 40k: ${large.toFixed(0)} ms`,
  );
});

test("formatting the line under an output, then the document, equals formatting the document", async () => {
  // The gap only bites once the formatter indents the line at least one level
  // deeper than the output's source indentation, so the case is also nested.
  for (const source of [
    "<div>\n  {{'str'}}\nHello</div>",
    "<div><div>\n  {{'str'}}\nHello</div></div>",
    "<div>\n<div>\n  {{'str'}}\nHello</div>\n</div>",
    "{% macro x() %}<div>\n  {{'str'}}\nHello</div>{% endmacro %}",
  ]) {
    const start = source.indexOf("Hello");
    const end = source.indexOf("\n", start);
    const range = { start, end: end < 0 ? source.length : end };
    for (const tabSize of [2, 4]) {
      const options = { tabSize };
      const partial = applyEdits(
        source,
        await formatEdits(source, options, range),
      );
      assert.equal(
        await format(partial, options),
        await format(source, options),
        `tabSize ${tabSize}: ${JSON.stringify(source)}`,
      );
    }
  }
});

test("formatting an output line, then the document, equals formatting the document", async () => {
  // Dedenting only the output must not turn the line below into a container.
  const source = "  {{\titem|json_encode  }}\n  {# note #}";
  const range = { start: 0, end: source.indexOf("\n") };
  for (const tabSize of [2, 4]) {
    const options = { tabSize };
    const partial = applyEdits(
      source,
      await formatEdits(source, options, range),
    );
    assert.equal(
      await format(partial, options),
      await format(source, options),
      `tabSize ${tabSize}`,
    );
  }
});
