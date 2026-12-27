import { useState } from 'preact/hooks'

interface Props { text: string, label: string, detail: string, done: string }

/** Copies text. If the browser refuses, shows the text to copy by hand. */
export function CopyButton({ text, label, detail, done }: Props) {
  const [result, setResult] = useState<'copied' | 'failed' | null>(null)
  const copy = () => navigator.clipboard.writeText(text).then(() => setResult('copied'), () => setResult('failed'))
  return (
    <>
      <button type="button" class="primary" aria-label={`${label} ${detail}`} onClick={copy}>{label}</button>
      <span class="copied" role="status">
        {result === 'copied' && `Copied. ${done}`}
        {result === 'failed' && <>Copy it by hand: <code>{text}</code> {done}</>}
      </span>
    </>
  )
}
