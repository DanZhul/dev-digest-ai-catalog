import type { Artifact, Catalog } from '../catalog.ts'
import { formatRoute } from '../links.ts'

const Codes = ({ items }: { items: string[] }) => <>{items.map((item, i) => <>{i > 0 && ', '}<code>{item}</code></>)}</>

interface Props { catalog: Catalog, artifact: Artifact, incomplete: boolean }

function AccessList({ catalog, artifact, incomplete }: Props) {
  const { hooks, scripts, mcpServers, allowedTools } = artifact.access
  const agents = artifact.type === 'agent' ? [artifact]
    : artifact.type === 'plugin' ? catalog.artifacts.filter((item) => item.type === 'agent' && item.plugin === artifact.plugin)
      : []
  if (!hooks.length && !scripts.length && !mcpServers.length && !allowedTools.length && !agents.length) {
    if (incomplete) return null
    return <p>{artifact.type === 'plugin' ? 'Nothing found:' : 'This component alone has'} no hooks, scripts, MCP servers, or tool permissions.</p>
  }
  return (
    <dl>
      {hooks.length > 0 && <>
        <dt>Hooks run on their own</dt>
        {hooks.map((hook) => (
          <dd>{hook.event}{hook.matcher && ` (${hook.matcher})`}: {hook.command ? <code>{hook.command}</code> : `${hook.type} hook`}</dd>
        ))}
      </>}
      {scripts.length > 0 && <>
        <dt>Scripts and executables</dt>
        {scripts.map((script) => <dd><code>{script}</code></dd>)}
      </>}
      {mcpServers.length > 0 && <>
        <dt>MCP servers</dt>
        {mcpServers.map((server) => (
          <dd>
            {server.name} ({server.transport}): <code>{server.target}</code>
            {server.env.length > 0 && <><br />Environment variables: <Codes items={server.env} /></>}
            {server.headers.length > 0 && <><br />Headers: <Codes items={server.headers} /></>}
          </dd>
        ))}
      </>}
      {allowedTools.length > 0 && <>
        <dt>Runs without asking</dt>
        <dd><Codes items={allowedTools} /></dd>
      </>}
      {agents.map(({ name, access: { agentTools } }) => <>
        <dt>Agent {name}</dt>
        <dd>{agentTools ? <>Limited to these tools: {agentTools.length ? <Codes items={agentTools} /> : 'none'}</> : 'Can use all available tools'}</dd>
      </>)}
    </dl>
  )
}

export function Access({ catalog, artifact }: { catalog: Catalog, artifact: Artifact }) {
  const plugin = catalog.artifacts.find((item) => item.type === 'plugin' && item.plugin === artifact.plugin)
  const incomplete = artifact.warnings.length > 0 || (plugin?.warnings.length ?? 0) > 0
  return (
    <section aria-labelledby="access">
      <h2 id="access">What it can access</h2>
      {artifact.external
        ? <p>Unknown. Check the source.</p>
        : <>
          <AccessList catalog={catalog} artifact={artifact} incomplete={incomplete} />
          {incomplete && <p class="error">This list may be incomplete: some files could not be read. Check the source.</p>}
          {plugin && plugin !== artifact && (
            <p>
              Installing adds the whole plugin. See{' '}
              <a href={formatRoute({ page: 'artifact', id: plugin.id })}>what the whole {plugin.name} plugin can access</a>.
            </p>
          )}
          <p class="hint">This list is generated automatically. It is not a security review.</p>
        </>}
    </section>
  )
}
