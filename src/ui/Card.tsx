import type { Catalog } from '../catalog.ts'
import { formatRoute, installCommands } from '../links.ts'
import type { Result } from '../search.ts'
import { CopyButton } from './Copy.tsx'

export function Card({ catalog, result: { artifact, excerpt } }: { catalog: Catalog, result: Result }) {
  const commands = installCommands(catalog, artifact)
  const title = artifact.displayName ?? artifact.name
  const origin = [
    artifact.type !== 'plugin' && artifact.plugin && `in plugin ${artifact.plugin}`,
    artifact.external && 'stored in another repository',
  ].filter(Boolean).join(' · ')
  return (
    <article class="card">
      <header>
        <span class={`type kind-${artifact.type}`}>{artifact.type}</span>
        {artifact.version && <span class="version">v{artifact.version}</span>}
      </header>
      <h2>{title}</h2>
      {artifact.description && <p>{artifact.description}</p>}
      {excerpt && <p class="excerpt">Match: {excerpt.before}<mark>{excerpt.match}</mark>{excerpt.after}</p>}
      <div class="actions">
        <span class="origin">{origin}</span>
        {commands && (
          <CopyButton text={commands.install} label="Copy install command" detail={`for ${title}`}
            done={`It installs the whole ${artifact.plugin} plugin.`} />
        )}
        <a class="button" href={formatRoute({ page: 'artifact', id: artifact.id })} aria-label={`Details of ${title}`}>Details</a>
      </div>
    </article>
  )
}
