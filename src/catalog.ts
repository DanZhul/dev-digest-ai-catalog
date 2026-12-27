// The catalog.json contract, version 1. The indexer in the private repository writes it.
export type ArtifactType = 'plugin' | 'skill' | 'agent' | 'command' | 'hook' | 'mcp' | 'document'

export interface HookAccess { event: string, matcher: string | null, type: string, command: string | null }
export interface McpAccess { name: string, transport: 'stdio' | 'http' | 'sse', target: string, env: string[], headers: string[] }

export interface Access {
  hooks: HookAccess[]
  scripts: string[]
  mcpServers: McpAccess[]
  allowedTools: string[]
  /** On an agent, null means all tools. Other types always have null. */
  agentTools: string[] | null
}

export interface Artifact {
  id: string
  type: ArtifactType
  name: string
  displayName: string | null
  description: string
  keywords: string[]
  plugin: string | null
  version: string | null
  path: string
  body: string
  files: { path: string, text: string }[]
  access: Access
  external: boolean
  warnings: string[]
}

export interface Catalog {
  schemaVersion: 1
  generatedAt: string
  commit: string
  marketplace: { name: string, repo: string, description: string }
  artifacts: Artifact[]
}

export type LoadErrorKind = 'invalid-token' | 'no-access' | 'not-built' | 'rate-limit' | 'offline' | 'unsupported'

export class LoadError extends Error {
  readonly kind: LoadErrorKind
  readonly retryAt?: Date

  constructor(kind: LoadErrorKind, retryAt?: Date) {
    super(kind)
    this.kind = kind
    this.retryAt = retryAt
  }
}

export function parseCatalog(raw: unknown): Catalog {
  const data = raw as Partial<Catalog> | null
  if (data?.schemaVersion !== 1 || !Array.isArray(data.artifacts) || !data.marketplace) throw new LoadError('unsupported')
  return data as Catalog
}
