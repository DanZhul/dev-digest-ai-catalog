import type { Catalog } from '../catalog.ts'
import { installCommands } from '../links.ts'
import { CopyButton } from './Copy.tsx'

/** The command that must be run once, before the first install. */
export function MarketplaceCommand({ catalog }: { catalog: Catalog }) {
  const plugin = catalog.artifacts.find((artifact) => artifact.type === 'plugin')
  const commands = plugin && installCommands(catalog, plugin)
  if (!commands) return null
  return (
    <section class="once">
      <h2>Before your first install</h2>
      <p><strong>Run once</strong> to add the marketplace to Claude Code:</p>
      <pre><code>{commands.add}</code></pre>
      <div class="actions">
        <CopyButton text={commands.add} label="Copy marketplace command" detail="" done="You need it only once on each computer." />
      </div>
    </section>
  )
}
