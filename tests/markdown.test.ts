import { expect, test } from 'vitest'
import { extractExamples, renderMarkdown } from '../src/markdown.ts'

const html = (text: string) => renderMarkdown(text, (path) => `https://github.com/x/${path}`)

test('removes scripts and handlers', () =>
  expect(html('<script>x()</script><a onclick="x()" href="javascript:x()">a</a>')).not.toMatch(/script|onclick/i))
test('removes everything that can load, submit, or restyle', () =>
  expect(html('<iframe src="//e.example"></iframe><form action="//e.example"><input></form><style>*{}</style><p style="color:red" class="top" id="token">a</p><svg><image href="//e.example/a.png"/></svg><video src="//e.example"></video>'))
    .not.toMatch(/iframe|form|input|style|class|id=|svg|video|e\.example/))
test('replaces images with their description', () => {
  expect(html('![Diagram](https://evil.example/a.png)')).toBe('<p>Diagram</p>\n')
  expect(html('<img src="https://evil.example/a.png" alt="x">')).not.toMatch(/img|evil/)
})
test('relative links go to GitHub', () => {
  expect(html('[a](docs/a.md)')).toContain('href="https://github.com/x/docs/a.md"')
  expect(html('<a href="docs/a.md">a</a>')).toContain('href="https://github.com/x/docs/a.md"')
})
test('external links open safely in a new tab', () => {
  const link = html('[a](https://example.com/?q=1#top)')
  expect(link).toContain('href="https://example.com/?q=1#top"')
  expect(link).toContain('target="_blank"')
  expect(link).toContain('rel="noopener noreferrer"')
})
test('section links do not change the address', () => expect(html('[a](#usage)')).not.toContain('href'))
test('a link to another scheme loses its address', () => expect(html('[a](data:text/html,x) [b](vscode:x) [c](//e.example)')).not.toMatch(/data:|vscode:/))
test('keeps tables and code', () => {
  expect(html('| a |\n|---|\n| b |')).toContain('<td>b</td>')
  expect(html('```sh\n<b>\n```')).toContain('&lt;b&gt;')
})

test('extracts examples', () => expect(extractExamples('# A\n## Examples\n- one\n## Next\ntwo')?.trim()).toBe('- one'))
test('examples keep deeper headings and code comments', () =>
  expect(extractExamples('## Examples\r\n### One\r\n```sh\r\n# comment\r\n```\r\n# End')?.trim()).toBe('### One\r\n```sh\r\n# comment\r\n```'))
test('a text without examples gives nothing', () => {
  expect(extractExamples('# A\n### Examples\nx')).toBeNull()
  expect(extractExamples('## Examples\n\n## Next')).toBeNull()
})
