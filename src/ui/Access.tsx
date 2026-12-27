import type { Artifact, Catalog } from '../catalog.ts'

const Codes = ({ items }: { items: string[] }) => <>{items.map((item, i) => <>{i > 0 && ', '}<code>{item}</code></>)}</>

function AccessList({ catalog, artifact }: { catalog: Catalog, artifact: Artifact }) {
  const { hooks, scripts, mcpServers, allowedTools } = artifact.access
  const agents = artifact.type === 'agent' ? [artifact]
    : artifact.type === 'plugin' ? catalog.artifacts.filter((item) => item.type === 'agent' && item.plugin === artifact.plugin)
      : []
  if (!hooks.length && !scripts.length && !mcpServers.length && !allowedTools.length && !agents.length) {
    return <p>Nothing found: no hooks, scripts, MCP servers, or tool permissions.</p>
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
  return (
    <section aria-labelledby="access">
      <h2 id="access">What it can access</h2>
      {artifact.external
        ? <p>Unknown. Check the source.</p>
        : <>
          <AccessList catalog={catalog} artifact={artifact} />
          <p class="hint">This list is generated automatically. It is not a security review.</p>
        </>}
    </section>
  )
}
