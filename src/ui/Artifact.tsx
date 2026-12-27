import { useEffect, useMemo, useRef } from 'preact/hooks'
import type { Artifact, Catalog } from '../catalog.ts'
import { formatRoute, githubLink, githubUrl, installCommands } from '../links.ts'
import { extractExamples, renderMarkdown } from '../markdown.ts'
import { Access } from './Access.tsx'
import { CopyButton } from './Copy.tsx'
import { MarketplaceCommand } from './MarketplaceCommand.tsx'

const linkTo = (artifact: Artifact) => formatRoute({ page: 'artifact', id: artifact.id })

function Markdown({ catalog, artifact, text }: { catalog: Catalog, artifact: Artifact, text: string }) {
  const html = useMemo(() => renderMarkdown(text, (link) => githubLink(catalog, artifact.path, link)), [catalog, artifact, text])
  // renderMarkdown sanitizes the text.
  return <div class="markdown" dangerouslySetInnerHTML={{ __html: html }} />
}

function Install({ catalog, artifact }: { catalog: Catalog, artifact: Artifact }) {
  const commands = installCommands(catalog, artifact)
  if (!commands) return null
  return (
    <section aria-labelledby="install">
      <h2 id="install">Install</h2>
      <p>This installs the whole {artifact.plugin} plugin:</p>
      <pre><code>{commands.install}</code></pre>
      <div class="actions">
        <CopyButton text={commands.install} label="Copy install command" detail="" done={`It installs the whole ${artifact.plugin} plugin.`} />
      </div>
      <MarketplaceCommand catalog={catalog} />
    </section>
  )
}

export function ArtifactPage({ catalog, id }: { catalog: Catalog, id: string }) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    scrollTo(0, 0)
    title.current?.focus({ preventScroll: true })
  }, [])
  const artifact = catalog.artifacts.find((item) => item.id === id)
  if (!artifact) {
    return (
      <div class="notice">
        <h1 ref={title} tabIndex={-1}>Artifact not found</h1>
        <p>It may have been renamed or removed. <a href="#/search">Search the catalog</a></p>
      </div>
    )
  }
  const isPlugin = artifact.type === 'plugin'
  const plugin = isPlugin ? undefined : catalog.artifacts.find((item) => item.type === 'plugin' && item.plugin === artifact.plugin)
  const components = isPlugin ? catalog.artifacts.filter((item) => item.type !== 'plugin' && item.plugin === artifact.plugin) : []
  const examples = isPlugin ? extractExamples(artifact.body) : null
  return (
    <div class="artifact">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="#/search">Catalog</a> / {artifact.name}</nav>
      <span class={`type kind-${artifact.type}`}>{artifact.type}</span>
      <h1 ref={title} tabIndex={-1}>{artifact.displayName ?? artifact.name}</h1>
      {artifact.description && <p class="lead">{artifact.description}</p>}
      <p class="origin">
        {plugin && <span>in plugin <a href={linkTo(plugin)}>{plugin.name}</a></span>}
        {artifact.version && <span>v{artifact.version}</span>}
        {artifact.external && <span>stored in another repository</span>}
        <a href={githubUrl(catalog, artifact.path)} target="_blank" rel="noopener noreferrer">View on GitHub</a>
      </p>
      {artifact.warnings.length > 0 && (
        <section class="error" aria-labelledby="warnings">
          <h2 id="warnings">Problems found while indexing</h2>
          <ul>{artifact.warnings.map((warning) => <li>{warning}</li>)}</ul>
        </section>
      )}
      {examples && (
        <section aria-labelledby="examples">
          <h2 id="examples">Example prompts</h2>
          <Markdown catalog={catalog} artifact={artifact} text={examples} />
        </section>
      )}
      {components.length > 0 && (
        <section aria-labelledby="components">
          <h2 id="components">Components</h2>
          <ul class="components">
            {components.map((item) => (
              <li>
                <span class={`type kind-${item.type}`}>{item.type}</span> <a href={linkTo(item)}>{item.name}</a>
                {item.description && <p>{item.description}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <Install catalog={catalog} artifact={artifact} />
      {artifact.type !== 'document' && <Access catalog={catalog} artifact={artifact} />}
      {artifact.body.trim() && (
        <section aria-labelledby="text">
          <h2 id="text">Full text</h2>
          <Markdown catalog={catalog} artifact={artifact} text={artifact.body} />
        </section>
      )}
      {artifact.files.length > 0 && (
        <section aria-labelledby="files">
          <h2 id="files">Files</h2>
          <ul>
            {artifact.files.map(({ path }) => (
              <li><a href={githubUrl(catalog, path)} target="_blank" rel="noopener noreferrer">{path}</a></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
