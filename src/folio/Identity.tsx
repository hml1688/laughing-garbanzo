import { useEffect, useRef, useState } from 'react'
import { CopyIcon } from '@phosphor-icons/react/dist/csr/Copy'
import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check'
import { HouseIcon } from '@phosphor-icons/react/dist/csr/House'
import { EnvelopeSimpleIcon } from '@phosphor-icons/react/dist/csr/EnvelopeSimple'
import { site, type Language } from '../content'

export function Badge({ lang, toggle }: { lang: Language; toggle: () => void }) {
  const zh = lang === 'zh'
  const [notice, setNotice] = useState('')
  const timer = useRef<number>(undefined)
  const label = useRef<HTMLSpanElement>(null)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  async function copy() {
    try {
      await navigator.clipboard.writeText(site.email)
      setNotice(zh ? '已复制邮箱' : 'Email copied')
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setNotice(''), 1850)
    } catch {
      if (label.current) {
        const range = document.createRange()
        range.selectNodeContents(label.current)
        const selection = window.getSelection()
        selection?.removeAllRanges()
        selection?.addRange(range)
      }
    }
  }
  const desc = zh ? '复制邮箱地址' : 'Copy email address'
  return (
    <div className="ft-machine">
      <button className="ft-lcd" onClick={copy} title={site.email} aria-label={desc + ' ' + site.email}>
        <span ref={label} aria-live="polite">
          {notice || site.email}
        </span>
      </button>
      <span className="ft-id">ID–9</span>
      <button className="ft-round ft-clip" onClick={copy} aria-label={desc} title={desc}>
        {notice ? <CheckIcon size={14} /> : <CopyIcon size={12} />}
      </button>
      <a
        className="ft-round ft-mail"
        href={'mailto:' + site.email}
        aria-label={zh ? '发送邮件' : 'Send email'}
      >
        <EnvelopeSimpleIcon weight="fill" size={16} />
      </a>
      <div className="ft-keys">
        <a aria-label={zh ? '返回原版' : 'Classic view'} href="/classic/" title={zh ? '返回原版' : 'Classic view'}>
          <HouseIcon weight="fill" size={15} />
        </a>
        <button aria-label={zh ? 'Switch to English' : '切换为中文'} onClick={toggle}>
          {zh ? 'EN' : '中'}
        </button>
        <a href={'https://github.com/' + site.github} aria-label="GitHub" target="_blank" rel="noreferrer">
          <span className="ft-github" aria-hidden="true" />
        </a>
      </div>
    </div>
  )
}
