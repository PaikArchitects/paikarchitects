import { useId, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import styles from './ProjectSummary.module.css'

type ProjectSummaryProps = {
  children: ReactNode
  titleSlot: number
  canFocus?: boolean
  style: CSSProperties
}

export function ProjectSummary({ children, titleSlot, canFocus = true, style }: ProjectSummaryProps) {
  const frameRef = useRef<HTMLDivElement>(null)
  const stackRef = useRef<HTMLDivElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const headingId = useId()

  useLayoutEffect(() => {
    const frame = frameRef.current
    const stack = stackRef.current
    if (!frame || !stack) return

    const measure = () => {
      const frameStyle = getComputedStyle(frame)
      const verticalPadding = parseFloat(frameStyle.paddingTop) + parseFloat(frameStyle.paddingBottom)
      const available = frame.getBoundingClientRect().height - verticalPadding
      if (available <= 0) return

      const setTitleSlot = (height: number) => stack.style.setProperty('--title-slot', `${height}px`)
      const setSpacing = (fraction: number) => stack.style.setProperty('--spacing', String(fraction))
      const height = () => stack.getBoundingClientRect().height

      // At normal heights keep the original title baseline and all field spacing.
      setTitleSlot(titleSlot)
      setSpacing(1)
      const preferred = height()
      let needsFullInfo = false
      if (preferred > available) {
        setTitleSlot(0)
        const withoutTitleSpace = height()
        if (withoutTitleSpace <= available) {
          setTitleSlot(titleSlot - (preferred - available))
        } else {
          setSpacing(0)
          const minimum = height()
          needsFullInfo = minimum > available
          if (!needsFullInfo && withoutTitleSpace > minimum) {
            setSpacing((available - minimum) / (withoutTitleSpace - minimum))
          }
        }
      }
      frame.toggleAttribute('data-overflow', needsFullInfo)
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(frame)
    observer.observe(stack)
    return () => observer.disconnect()
  }, [titleSlot])

  return (
    <div ref={frameRef} className={styles.frame} style={style}>
      <div className={styles.preview}>
        <div ref={stackRef} className={styles.stack}>{children}</div>
      </div>
      <button
        type="button"
        className={styles.open}
        aria-haspopup="dialog"
        tabIndex={canFocus ? 0 : -1}
        onPointerDown={event => event.stopPropagation()}
        onPointerUp={event => event.stopPropagation()}
        onClick={() => dialogRef.current?.showModal()}
      >
        Full info / 전체 정보
      </button>
      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby={headingId}
        onPointerDown={event => event.stopPropagation()}
        onPointerUp={event => event.stopPropagation()}
        onKeyDown={event => event.stopPropagation()}
      >
        <div className={styles.dialogHeader}>
          <h2 id={headingId}>Full info / 전체 정보</h2>
          <button type="button" onClick={() => dialogRef.current?.close()}>Close / 닫기</button>
        </div>
        <div className={styles.dialogBody} tabIndex={0} role="region" aria-labelledby={headingId}>
          <div className={styles.stack}>{children}</div>
        </div>
      </dialog>
    </div>
  )
}
