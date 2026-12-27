import { useEffect, useRef, useState, Fragment, type FormEvent } from 'react'
import { site, type Language } from '../content'
import { reduced } from './scroll'
import { paths } from './routes'

const copy = {
  zh: [
    '你好，我是佳杰！',
    '欢迎聊聊机器人和智能硬件，也可以告诉我你的合作想法。',
    '在下方写下留言，点击箭头就能打开邮件草稿。其他联系方式在页尾。',
  ],
  en: [
    'Hey there!',
    'I’d love to hear about your ideas for robotics or smart hardware.',
    'Write a note below to open an email draft. You can also reach me via the links at the bottom of this page.',
  ],
}

export function Contact({ lang }: { lang: Language }) {
  const zh = lang === 'zh'
  const [draft, change] = useState('')
  const [shown, reveal] = useState(() => (reduced() ? 3 : 0))
  const [notes, setNotes] = useState<string[]>([])
  const [now] = useState(() => new Date())
  const input = useRef<HTMLTextAreaElement>(null)
  const chat = useRef<HTMLDivElement>(null)
  const messages = copy[lang]
  const mailto = (body: string) =>
    'mailto:' +
    site.email +
    '?subject=' +
    encodeURIComponent(zh ? '来自作品集的留言' : 'Portfolio enquiry') +
    '&body=' +
    encodeURIComponent(body)
  useEffect(() => {
    if (shown === messages.length) return
    const t = setTimeout(() => reveal(shown + 1), shown === 0 ? 530 : 710)
    return () => clearTimeout(t)
  }, [shown, messages])
  useEffect(() => {
    const body = chat.current!
    body.scrollTo({ top: body.scrollHeight, behavior: reduced() ? 'instant' : 'smooth' })
  }, [shown, notes, draft])
  useEffect(() => {
    const area = input.current!
    area.style.height = 'auto'
    area.style.height = Math.min(96, area.scrollHeight) + 'px'
  }, [draft])
  const send = (e: FormEvent) => {
    e.preventDefault()
    const text = draft.trim()
    if (!text) return
    reveal(3)
    setNotes([...notes, text])
    change('')
    window.location.href = mailto(text)
  }
  return (
    <main>
      <div className="contact-wrap">
        <h1 className="contact-intro reveal">
          {zh ? '和我聊聊吧！' : 'Get in touch with me!'}
          <span>{zh ? '欢迎交流项目与合作。' : 'I’m open to new collaborations.'}</span>
        </h1>
        <section className="thread reveal" aria-label={zh ? '联系郝佳杰' : 'Contact Jiajie'}>
          <a href={paths.about} className="thread__head">
            <img src="/portraits/avatar.webp" alt="" />
            <span className="thread__name">
              {zh ? '郝佳杰' : 'Jiajie'}
              <svg viewBox="0 0 4 7" aria-hidden="true">
                <path
                  fill="#c9c9cb"
                  d="M.79.13A.46.46 0 0 0 0 .47c0 .13.05.25.14.34L2.88 3.5.14 6.2a.47.47 0 0 0 .65.67l3.05-3A.5.5 0 0 0 4 3.5a.5.5 0 0 0-.16-.36L.79.13Z"
                />
              </svg>
            </span>
          </a>
          <div
            className="thread__body"
            ref={chat}
            role="log"
            data-lenis-prevent={notes.length ? true : undefined}
          >
            <p className="thread__time">
              {zh ? '今天 ' : 'Today at '}
              {now.toLocaleTimeString(zh ? 'zh-CN' : 'en-US', { hour: 'numeric', minute: '2-digit' })}
            </p>
            <div className="msg-group">
              {messages.slice(0, shown).map((m, i) => (
                <p key={i} className={'msg pop-in' + (i === shown - 1 ? ' has-tail' : '')}>
                  {m}
                </p>
              ))}
              {shown < 3 && (
                <div className="msg typing" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </div>
              )}
            </div>
            {notes.map((message, i) => (
              <Fragment key={i}>
                <div className="msg-group msg-group--me">
                  <p className="msg has-tail pop-in">{message}</p>
                  <a className="msg-status" href={mailto(message)}>
                    {zh ? '请在邮件应用中确认发送 · 重新打开' : 'Send in your mail app · Reopen draft'}
                  </a>
                </div>
                {i === notes.length - 1 && (
                  <a className="msg-status" href={'mailto:' + site.email}>
                    {site.email}
                  </a>
                )}
              </Fragment>
            ))}
          </div>
          <form className={'composer' + (draft.trim() ? ' has-text' : '')} onSubmit={send}>
            <a
              href={'mailto:' + site.email}
              className="composer__add"
              title={site.email}
              aria-label={zh ? '新建邮件' : 'New email'}
            >
              <svg viewBox="0 0 14 14">
                <path d="M7 1v12M1 7h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </a>
            <div className="composer__field">
              <textarea
                ref={input}
                value={draft}
                rows={1}
                maxLength={1200}
                aria-label={zh ? '留言' : 'Message'}
                placeholder="iMessage"
                onChange={(e) => change(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === 'Enter' &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing &&
                    !matchMedia('(pointer: coarse)').matches
                  )
                    send(e)
                }}
              />
              <span className="composer__mic" aria-hidden="true">
                <svg viewBox="0 0 12 16">
                  <path
                    fill="currentColor"
                    d="M6 10.5A2.75 2.75 0 0 0 8.75 7.75v-5a2.75 2.75 0 1 0-5.5 0v5A2.75 2.75 0 0 0 6 10.5Zm4.6-3.35a.6.6 0 0 0-.6.6 4 4 0 0 1-8 0 .6.6 0 1 0-1.2 0 5.2 5.2 0 0 0 4.6 5.17v1.88H3.6a.6.6 0 1 0 0 1.2h4.8a.6.6 0 1 0 0-1.2H6.6v-1.88a5.2 5.2 0 0 0 4.6-5.17.6.6 0 0 0-.6-.6Z"
                  />
                </svg>
              </span>
              <button
                type="submit"
                disabled={!draft.trim()}
                className="composer__send"
                aria-label={zh ? '打开邮件草稿' : 'Open email draft'}
              >
                <svg viewBox="0 0 14 14">
                  <path
                    d="M7 12V2M2.5 6.5 7 2l4.5 4.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  )
}
