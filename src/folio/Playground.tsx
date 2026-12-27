import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check'
import { MagicWandIcon } from '@phosphor-icons/react/dist/csr/MagicWand'
import { SunIcon } from '@phosphor-icons/react/dist/csr/Sun'
import { MoonIcon } from '@phosphor-icons/react/dist/csr/Moon'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'
import type { Language } from '../content'
import './playground.css'

const tabs = {
  lighting: ['光照', 'Lighting'],
  render: ['渲染', 'Render'],
  variants: ['外观', 'Variants'],
}
const shaders = {
  final: ['成品', 'Final'],
  clay: ['白模', 'Clay'],
  normals: ['法线', 'Normals'],
  albedo: ['基础色', 'Albedo'],
  occlusion: ['环境遮蔽', 'Occlusion'],
  height: ['高度', 'Height'],
}
const switches = {
  proxies: ['阴影代理', 'Shadow proxies'],
  rig: ['光源位置', 'Light rig'],
  redraws: ['重绘区域', 'Redraws'],
  resolution: ['分辨率', 'Resolution'],
}
const variants = {
  dart: [
    ['纸飞机', 'Paper airplane'],
    ['箭头型', 'Arrowhead'],
    ['基础型', 'Basic dart'],
  ],
  pointer: [
    ['光标', 'Cursor'],
    ['系统默认', 'More native'],
    ['手型指针', 'Pointer allowed'],
  ],
  apple: [
    ['背景', 'Background'],
    ['宜家', 'IKEA'],
    ['苹果商店', 'Apple Store'],
  ],
}
const ranges = {
  height: { label: ['高度', 'Height'], min: 36, max: 180, step: 6, suffix: 'px' },
  temperature: { label: ['色温', 'Colour temperature'], min: 2700, max: 10000, step: 100, suffix: 'K' },
  glow: { label: ['背光强度', 'Backlight glow'], min: 0, max: 2, step: 0.05, suffix: '%' },
}
const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[]
const groups = {
  lighting: ['direction', ...keys(ranges)],
  render: ['shading', ...keys(switches)],
  variants: keys(variants),
} as const

export type Settings = {
  theme: 'auto' | 'light' | 'dark'
  direction: number
  height: number
  temperature: number
  glow: number
  shading: keyof typeof shaders
} & Record<keyof typeof switches | keyof typeof variants, boolean>

export const defaults: Settings = {
  theme: 'auto',
  direction: 125,
  height: 66,
  temperature: 6500,
  glow: 1.15,
  shading: 'final',
  proxies: false,
  rig: false,
  redraws: false,
  resolution: false,
  dart: false,
  pointer: false,
  apple: false,
}

type Props = { lang: Language; value: Settings; onChange: (next: Settings) => void }

function DirectionDial({ lang, value, onChange }: Props) {
  function turn(e: PointerEvent<HTMLDivElement>) {
    const { x, y, width, height } = e.currentTarget.getBoundingClientRect()
    const dx = e.clientX - x - width / 2
    const dy = e.clientY - y - height / 2
    if (Math.hypot(dx, dy) < 4) return
    onChange({ ...value, direction: (360 + Math.round((Math.atan2(dy, dx) * 180) / Math.PI)) % 360 })
  }

  const angle = value.direction
  return (
    <div className="pg-direction">
      <div
        className="pg-dial"
        role="slider"
        tabIndex={0}
        aria-label={lang === 'zh' ? '光照方向' : 'Light direction'}
        aria-valuemin={0}
        aria-valuemax={359}
        aria-valuenow={angle}
        aria-valuetext={angle + '°'}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          turn(e)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) turn(e)
        }}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 15 : 1
          const positions: Record<string, number> = {
            ArrowLeft: angle - step,
            ArrowDown: angle - step,
            ArrowRight: angle + step,
            ArrowUp: angle + step,
            PageUp: angle + 15,
            PageDown: angle - 15,
            Home: 0,
            End: 359,
          }
          if (!(e.key in positions)) return
          e.preventDefault()
          onChange({ ...value, direction: (positions[e.key] + 360) % 360 })
        }}
      >
        <span style={{ transform: 'rotate(' + angle + 'deg)' }} />
      </div>
      <output>{angle}°</output>
    </div>
  )
}

export function Playground({ lang, value, onChange }: Props) {
  const zh = lang === 'zh'
  const locale = zh ? 0 : 1
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<keyof typeof tabs>('lighting')
  const root = useRef<HTMLDivElement>(null)
  const wand = useRef<HTMLButtonElement>(null)
  const id = useId()
  const active = groups[tab]
  const changed = active.some((key) => value[key] !== defaults[key])

  function close() {
    setOpen(false)
    requestAnimationFrame(() => wand.current?.focus({ preventScroll: true }))
  }

  useEffect(() => {
    if (!open) return
    root.current?.querySelector<HTMLInputElement>('.pg-tabs input:checked')?.focus({ preventScroll: true })
    const onOutside = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      close()
    }
    document.addEventListener('pointerdown', onOutside, true)
    document.addEventListener('focusin', onOutside)
    document.addEventListener('keydown', onEscape, true)
    return () => {
      document.removeEventListener('pointerdown', onOutside, true)
      document.removeEventListener('focusin', onOutside)
      document.removeEventListener('keydown', onEscape, true)
    }
  }, [open])

  const themes = {
    auto: [zh ? '自动' : 'Auto', 'A'],
    light: [zh ? '浅色' : 'Light', <SunIcon key="sun" size={17} />],
    dark: [zh ? '深色' : 'Dark', <MoonIcon key="moon" size={16} />],
  } as const
  const title = zh ? '效果设置' : 'Playground'

  return (
    <div
      className="folio-playground"
      ref={root}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        className="pg-glass pg-trigger"
        type="button"
        ref={wand}
        aria-label={zh ? '打开效果设置' : 'Open playground'}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(true)}
      >
        <MagicWandIcon size={16} weight="bold" />
      </button>
      {open && (
        <div className="pg-panel pg-glass" id={id} role="dialog" aria-label={title}>
          <div className="pg-tabs" role="radiogroup" aria-label={title}>
            {keys(tabs).map((key) => (
              <label key={key}>
                <input type="radio" name={id + 'tabs'} checked={tab === key} onChange={() => setTab(key)} />
                {tabs[key][locale]}
              </label>
            ))}
          </div>
          <div className="pg-main" key={tab}>
            {tab === 'lighting' && (
              <>
                <DirectionDial lang={lang} value={value} onChange={onChange} />
                {keys(ranges).map((key) => {
                  const { min, max, step, suffix, label } = ranges[key]
                  const unit = Math.round(value[key] * (key === 'glow' ? 100 : 1)) + suffix
                  return (
                    <label key={key} className="pg-range">
                      {label[locale]} <output>{unit}</output>
                      <input
                        type="range"
                        aria-label={label[locale]}
                        aria-valuetext={unit}
                        min={min}
                        max={max}
                        step={step}
                        value={value[key]}
                        data-setting={key}
                        style={
                          { '--progress': ((value[key] - min) / (max - min)) * 100 + '%' } as CSSProperties
                        }
                        onChange={(e) => onChange({ ...value, [key]: e.currentTarget.valueAsNumber })}
                      />
                    </label>
                  )
                })}
              </>
            )}
            {tab === 'render' && (
              <>
                <fieldset className="pg-options">
                  <legend>{zh ? '着色' : 'Shading'}</legend>
                  {keys(shaders).map((key) => (
                    <label key={key}>
                      <input
                        type="radio"
                        name={id + 'shading'}
                        checked={value.shading === key}
                        onChange={() => onChange({ ...value, shading: key })}
                      />
                      <CheckIcon size={13} weight="bold" />
                      {shaders[key][locale]}
                    </label>
                  ))}
                </fieldset>
                <fieldset className="pg-switches">
                  <legend>{zh ? '叠加显示' : 'Overlays'}</legend>
                  {keys(switches).map((key) => (
                    <label key={key}>
                      {switches[key][locale]}
                      <input
                        type="checkbox"
                        role="switch"
                        checked={value[key]}
                        onChange={(e) => onChange({ ...value, [key]: e.currentTarget.checked })}
                      />
                    </label>
                  ))}
                </fieldset>
              </>
            )}
            {tab === 'variants' &&
              keys(variants).map((key) => (
                <fieldset key={key} className="pg-options">
                  <legend>{variants[key][0][locale]}</legend>
                  {[false, true].map((enabled) => (
                    <label key={String(enabled)}>
                      <input
                        type="radio"
                        name={id + key}
                        checked={value[key] === enabled}
                        onChange={() => onChange({ ...value, [key]: enabled })}
                      />
                      <CheckIcon size={13} weight="bold" />
                      {variants[key][enabled ? 2 : 1][locale]}
                    </label>
                  ))}
                </fieldset>
              ))}
          </div>
          <div className="pg-actions">
            <button
              type="button"
              disabled={!changed}
              onClick={() =>
                onChange({ ...value, ...Object.fromEntries(active.map((key) => [key, defaults[key]])) })
              }
            >
              {zh ? '重置' + tabs[tab][0] : 'Reset ' + tab}
            </button>
            <button type="button" aria-label={zh ? '关闭效果设置' : 'Close playground'} onClick={close}>
              <XIcon size={16} weight="bold" />
            </button>
          </div>
        </div>
      )}
      <div className="pg-glass pg-modes" role="radiogroup" aria-label={zh ? '配色方案' : 'Color scheme'}>
        {keys(themes).map((key) => (
          <label key={key} title={themes[key][0]}>
            <input
              type="radio"
              name={id + 'mode'}
              aria-label={themes[key][0]}
              checked={value.theme === key}
              onChange={() => onChange({ ...value, theme: key })}
            />
            {themes[key][1]}
          </label>
        ))}
      </div>
    </div>
  )
}
