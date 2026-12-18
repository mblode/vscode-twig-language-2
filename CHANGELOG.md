## Unreleased

- Indentation beneath a standalone Twig output counts as a container only when it is deeper than the formatter's own indent for that line. Formatting a selection and then the whole document now gives the same result as formatting the document once (#128).
- Format long single-line templates in linear time: 40,000 `{{ a }}` outputs on one line took 21 s and went past the formatting timeout; they now take under 1 s.
- Keep a nameless attribute such as `<k ="">` apart from the tag name, instead of refusing to format the document.
- Keep a `<script>` or `<style>` body unchanged when Prettier would not format it the same way twice (invalid CSS such as `t{r:()}@m(`, or a byte order mark).

## 0.13.2

- Preserve intentional indentation beneath Twig calls that render HTML containers, and recognize Twig expressions directly after HTML tag names (#128).
- Highlight Twig fenced code blocks in Markdown source view (#130).

## 0.13.1

- Emmet works in Twig files with no setup and never expands text inside `{{ }}`, `{% %}` or `{# #}`, HTML tags, attribute values or comments. `<style>` bodies and `style=""` values use CSS abbreviations. The `emmet.*` settings apply (#85).
- If `emmet.includeLanguages` still maps `twig`, a one-time message offers to remove only that entry, since it turns on VS Code's own Emmet, which expands inside Twig tags.
- Tab is no longer remapped inside Twig tags, so it accepts suggestions again.
- Template names open through Go to Definition only (Ctrl/Cmd-click, F12 and Peek), no longer also as document links, so Ctrl/Cmd-click triggers one action.

## 0.13.0

- Ctrl/Cmd-click and Go to Definition on template names in `include`, `extends`, `embed`, `import`, `from`, `use`, `include()` and `source()`, resolved through the new `templatePaths` and `templateNamespaces` settings (#108).
- Add `craftSnippets` to hide Craft CMS snippets such as `switch` (#80) and `snippetQuotes` for single-quoted Twig strings in snippets (#63). Snippets are now provided as completions so these settings apply immediately; they no longer appear in **Insert Snippet**. The `round` snippet now uses double quotes like the rest.
- Insert attribute quotes after typing `=`, following `html.autoCreateQuotes` and `html.completion.attributeDefaultValue` (#96).
- Tab inside a Twig tag moves to the next snippet placeholder instead of accepting an Emmet suggestion (#85).
- Highlight any test name after `is` / `is not`, including `is not defined`, and add `customTests`, `customFilters` and `customFunctions` for completion and hover (#79).
- Highlight and format MJML `<mj-style>` bodies as CSS.
- Keep a space between an unquoted attribute value and `/>`: `<input value=1 />` no longer becomes `value=1/>`, which HTML reads as `value="1/"`.

## 0.12.2

- Keep the author's padding inside hash braces, so `with { "content": "x" }` is no longer tightened to `{"content": "x"}` (#124).
- Place the cursor inside the padding after auto-closing `{{`, `{%` and `{#`: `{{ | }}` instead of `{{| }}` (#123).

## 0.12.1

- Parse Twig block structure before formatting; mismatched or incomplete blocks now leave the document unchanged.
- Preserve unknown custom tags and paired bodies, including indentation, while formatting supported surrounding syntax.
- Keep conditional HTML wrappers working across separate Twig blocks; add shared parser regression coverage.

## 0.12.0

- Share the Twig formatter and language assets across both extension IDs while preserving their existing settings and language modes.
- Fix embedded CSS/JavaScript/SCSS scope leakage, escaped strings, compact operators, custom element names, unquoted attributes, verbatim priority and argument-free default filters.
- Fix snippet scopes and the malformed Craft assets query; allow Twig delimiter completion immediately before HTML closing tags.
- Declare untrusted and virtual workspace support and use URI-aware ignore matching.
- Add HTML attribute/tag completion, hover and automatic closing tags through the bundled Microsoft HTML language service.

# Changelog

All notable changes to this project will be documented in this file.

## [0.11.0] - 2026-09-08

### Changed

- Replace PrettyDiff with a source-preserving Twig/HTML formatter. Twig comparisons and nested quotes inside attributes no longer pass through an HTML-only parser.
- Preserve attribute case/order, inline text, trim controls, raw regions and custom embedded blocks. Repeated formatting is stable across the regression corpus.
- Format safely parseable JavaScript/CSS with bundled Prettier; preserve ambiguous Twig-generated bodies.
- Follow current document indentation and apply settings changes immediately. Format selections with surrounding document context and return small edits.
- Isolate formatting in a worker with cancellation, stale-result protection, a time limit and a 2 MiB input limit. Incomplete tokens return no edits.
- Deprecate PrettyDiff-only transformations. Add file ignore globs, ignore regions, `embeddedFormatting` and `formatTimeout`. See README for migration details.
- Require VS Code 1.85+. Keep existing syntax highlighting, snippets and hover assets.

### Verification

- Add issue/review-derived regressions, historical source fixtures, repeated-format and literal-preservation checks, official Twig PHP lexer/render checks, and real VS Code document/selection/save tests.
- Add CI checks and verify the packaged extension independently of the development checkout.

## [0.10.0] - 2026-08-01

### Fixed

- The `spaceClose` setting is now applied. It was being read from a misspelled key, so enabling it never added the space to self-closing tags ([#105](https://github.com/mblode/vscode-twig-language-2/issues/105))
- The formatter is always registered on activation. It previously bailed out when no editor was active yet, causing intermittent "no formatter for twig installed" errors ([#111](https://github.com/mblode/vscode-twig-language-2/issues/111), [#115](https://github.com/mblode/vscode-twig-language-2/issues/115))
- `is not <test>` is highlighted, e.g. `is not empty` and `is not defined`. Added the `null` and `same as` tests ([#78](https://github.com/mblode/vscode-twig-language-2/issues/78))
- `verbatim` blocks are treated as raw text, so Twig-like symbols inside them no longer leak highlighting into the rest of the file ([#76](https://github.com/mblode/vscode-twig-language-2/issues/76))

### Added

- Highlighting for the Twig 3 `types` tag
- Auto-closing pairs, so typing `{{`, `{%`, or `{#` inserts the matching close with surrounding spaces ([#88](https://github.com/mblode/vscode-twig-language-2/issues/88))
- Pressing Enter between HTML tags now indents the same way the built-in HTML language does ([#59](https://github.com/mblode/vscode-twig-language-2/issues/59))
- `with`, `withb`, and `endwith` snippets

## [0.8.0] - 2019-04-17

### Changed

- Pretty Diff formatting bug has been solved correctly

### Added

- Added many more configuration options

## [0.7.0] - 2019-04-01

### Changed

- Fixed bug that clears entire document and only leaves the script tag
- Preserved new lines
- Updated packages
- Converted extension to ES6

## [0.6.0] - 2019-02-26

### Changed

- Updated snippets for Craft CMS 3

## [0.5.1] - 2019-01-31

## Added

- Add changelog (finally)

### Changed

- Update Prettydiff package to 100.1.7

## [0.4.4] - 2019-01-05

### Changed

- Move to Pretty Diff 3
- Clean up package.json
- Refactor format selection based on Unibeautify and Prettier
- Fix extension settings to match Pretty Diff 3's option changes
- Fix tab size issue
- Update readme to be more clear about limitations of the extension

## [0.3.2] - 2018-04-02

### Changed

- Fix issues with snippes
- Refine readme documentation

## [0.2.11] - 2018-01-20

### Added

- Create new extension based on Twig Language 1

### Changed

- Change name to Twig Language 2
- Update readme based on name change
- Change activation events
