import type { Catalog } from '../catalog.ts'
import { autoUpdateSettings, installCommands } from '../links.ts'
import { CopyButton } from './Copy.tsx'

/** The setup that is needed once on each computer: add the marketplace and turn on its automatic updates. */
export function MarketplaceCommand({ catalog }: { catalog: Catalog }) {
  const plugin = catalog.artifacts.find((artifact) => artifact.type === 'plugin')
  const commands = plugin && installCommands(catalog, plugin)
  if (!commands) return null
  const settings = autoUpdateSettings(catalog)
  return (
    <section class="once">
      <h2>Before your first install</h2>
      <p><strong>Run once</strong> to add the marketplace to Claude Code:</p>
      <pre><code>{commands.add}</code></pre>
      <div class="actions">
        <CopyButton text={commands.add} label="Copy marketplace command" detail="" done="You need it only once on each computer." />
      </div>
      <h3>Turn on automatic updates</h3>
      <p>Automatic updates are off by default for this marketplace. Until you turn them on, your plugins stay at the version you installed. Use one of these ways:</p>
      <ul>
        <li><strong>In Claude Code:</strong> run <code>/plugin</code>, open <strong>Marketplaces</strong>, select <strong>{catalog.marketplace.name}</strong>, and turn on auto-update.</li>
        <li><strong>In a file:</strong> add this to <code>~/.claude/settings.json</code>. If the file already has <code>extraKnownMarketplaces</code>, add only the <code>{catalog.marketplace.name}</code> entry to it.</li>
      </ul>
      <pre><code>{settings}</code></pre>
      <div class="actions">
        <CopyButton text={settings} label="Copy settings" detail="for automatic updates" done="Merge it into ~/.claude/settings.json." />
      </div>
      <p>Claude Code then checks for updates in each session, within about 10 minutes of your first message. A new version loads the next time you start Claude Code, or right away with <code>/reload-plugins</code>.</p>
    </section>
  )
}
