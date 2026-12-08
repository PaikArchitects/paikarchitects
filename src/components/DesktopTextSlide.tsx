import { memo, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import type { PortableTextBlock, TextSlide } from '@/types'
import styles from './DesktopTextSlide.module.css'

const SINGLE_WIDTH = 560
const PARALLEL_WIDTH = 920
type Language = 'en' | 'ko'
type Span = PortableTextBlock['children'][number]

function hasText(blocks?: PortableTextBlock[] | null) {
  return blocks?.some(block => block.children.some(span => span.text.trim() !== '')) ?? false
}

export function getDesktopTextSlideWidth(slide: TextSlide, availableWidth: number) {
  const width = Math.max(0, availableWidth)
  if (width >= PARALLEL_WIDTH && hasText(slide.body.en) && hasText(slide.body.ko)) return PARALLEL_WIDTH
  return Math.min(width, SINGLE_WIDTH)
}

function sliceSpans(spans: Span[], start: number, end: number) {
  const result: Span[] = []
  let offset = 0
  for (const span of spans) {
    const from = Math.max(start - offset, 0)
    const to = Math.min(end - offset, span.text.length)
    if (to > from) result.push({ ...span, text: span.text.slice(from, to) })
    offset += span.text.length
    if (offset >= end) break
  }
  return result
}

// A blank line and a new Portable Text block both start a paragraph. Locate
// breaks across span boundaries so a mark change never splits a word or line.
function paragraphsFrom(blocks?: PortableTextBlock[] | null) {
  const paragraphs: Span[][] = []
  for (const block of blocks ?? []) {
    const text = block.children.map(span => span.text).join('')
    const separators = text.matchAll(/(?:\r\n|\n|\r(?!\n))(?:[^\S\r\n]*(?:\r\n|\n|\r(?!\n)))+/g)
    let start = 0
    function append(end: number) {
      if (text.slice(start, end).trim()) paragraphs.push(sliceSpans(block.children, start, end))
    }
    for (const match of separators) {
      append(match.index)
      start = match.index + match[0].length
    }
    append(text.length)
  }
  return paragraphs
}

function withMarkedLead(paragraphs: Span[][]) {
  const [first, ...rest] = paragraphs
  if (!first) return
  const fullyBold = (spans: Span[]) => spans.every(span => !span.text.trim() || span.marks?.includes('strong'))
  if (fullyBold(first)) return rest.length ? paragraphs : undefined

  // Studio also permits a bold title and ordinary body in one block,
  // separated by a single soft return instead of a paragraph break.
  const text = first.map(span => span.text).join('')
  const newline = /\r\n|[\r\n]/.exec(text)
  if (!newline || !text.slice(0, newline.index).trim()) return
  const lead = sliceSpans(first, 0, newline.index)
  if (!fullyBold(lead)) return
  return [lead, sliceSpans(first, newline.index + newline[0].length, text.length), ...rest]
}

function Paragraph({ spans }: { spans: Span[] }) {
  return <p>{spans.map((span, i) => {
    const italic = span.marks?.includes('em') ? <em>{span.text}</em> : span.text
    return span.marks?.includes('strong')
      ? <strong key={i}>{italic}</strong>
      : <span key={i}>{italic}</span>
  })}</p>
}

function LanguageColumn({ language, paragraphs, alignLead }: {
  language: Language
  paragraphs: Span[][]
  alignLead: boolean
}) {
  return (
    <div className={styles.column} lang={language}>
      {alignLead && <Paragraph spans={paragraphs[0]} />}
      <div className={styles.paragraphs}>
        {(alignLead ? paragraphs.slice(1) : paragraphs).map((spans, i) => <Paragraph key={i} spans={spans} />)}
      </div>
    </div>
  )
}

function overScrollbar(event: PointerEvent<HTMLDivElement>) {
  const element = event.currentTarget
  if (event.target !== element || element.scrollHeight <= element.clientHeight) return false
  const right = element.getBoundingClientRect().right
  // Overlay scrollbars occupy no layout width. Leave their narrow hit area
  // to the browser instead of starting the track's pointer capture there.
  return event.clientX >= right - Math.max(8, element.offsetWidth - element.clientWidth)
}

export const DesktopTextSlide = memo(function DesktopTextSlide({ slide, width, canFocus, onControlHover }: {
  slide: TextSlide
  width: number
  canFocus: boolean
  onControlHover?: (hovered: boolean) => void
}) {
  const english = useMemo(() => paragraphsFrom(slide.body.en), [slide.body.en])
  const korean = useMemo(() => paragraphsFrom(slide.body.ko), [slide.body.ko])
  const bilingual = english.length > 0 && korean.length > 0
  const parallel = bilingual && width >= PARALLEL_WIDTH
  const switchable = bilingual && !parallel
  const markedEnglish = useMemo(() => withMarkedLead(english), [english])
  const markedKorean = useMemo(() => withMarkedLead(korean), [korean])
  const alignLead = Boolean(parallel && markedEnglish && markedKorean)
  const [selected, setSelected] = useState<Language>('en')
  const active = bilingual ? selected : english.length ? 'en' : 'ko'
  const hoveringControl = useRef(false)
  const setControlHover = (hovered: boolean) => {
    if (hoveringControl.current === hovered) return
    hoveringControl.current = hovered
    onControlHover?.(hovered)
  }
  useEffect(() => () => {
    if (hoveringControl.current) onControlHover?.(false)
  }, [onControlHover])

  return (
    <div className={styles.frame} onPointerLeave={() => setControlHover(false)}>
      {switchable && (
        <div className={styles.selector} role="group" aria-label="Text language"
          onPointerEnter={() => setControlHover(true)} onPointerLeave={() => setControlHover(false)}
          onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}
        >
          {(['en', 'ko'] as const).map(language => (
            <button key={language} type="button" lang={language} aria-pressed={selected === language} tabIndex={canFocus ? 0 : -1}
              aria-label={language === 'en' ? 'English' : '한국어'}
              onClick={() => setSelected(language)}
            >{language === 'en' ? 'EN' : '한글'}</button>
          ))}
        </div>
      )}
      <div key={parallel ? 'both' : active}
        className={styles.scroller} role="region" aria-label="Project text" tabIndex={canFocus ? 0 : -1}
        onPointerMove={event => setControlHover(overScrollbar(event))}
        onPointerLeave={() => setControlHover(false)}
        onPointerDown={event => { if (overScrollbar(event)) event.stopPropagation() }}
        onPointerUp={event => { if (overScrollbar(event)) event.stopPropagation() }}
      >
        <div className={styles.copy} data-parallel={parallel} data-aligned-lead={alignLead}>
          {(parallel || active === 'en') && (
            <LanguageColumn language="en" paragraphs={(alignLead && markedEnglish) || english} alignLead={alignLead} />
          )}
          {(parallel || active === 'ko') && (
            <LanguageColumn language="ko" paragraphs={(alignLead && markedKorean) || korean} alignLead={alignLead} />
          )}
        </div>
      </div>
    </div>
  )
})
