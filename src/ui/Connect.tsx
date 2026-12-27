import { useEffect, useRef, useState } from 'preact/hooks'

interface Props { message: string | null, onConnect: (token: string, remember: boolean) => void }

export function Connect({ message, onConnect }: Props) {
  const field = useRef<HTMLInputElement>(null)
  const [remember, setRemember] = useState(true)
  useEffect(() => field.current?.focus(), [])

  const submit = (event: Event) => {
    event.preventDefault()
    const token = field.current?.value.trim()
    if (token) onConnect(token, remember)
  }
  return (
    <form class="connect" onSubmit={submit}>
      <h1>Connect to the marketplace</h1>
      {message && <p class="error" role="alert">{message}</p>}
      <label for="token">Paste the team token</label>
      <input id="token" ref={field} type="password" autocomplete="off" spellcheck={false} required aria-describedby="token-help" />
      <p id="token-help" class="hint">Find it in the team password manager or ask the marketplace owner.</p>
      <label class="check">
        <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.currentTarget.checked)} />
        Remember on this device
      </label>
      <button type="submit" class="primary">Connect</button>
    </form>
  )
}
