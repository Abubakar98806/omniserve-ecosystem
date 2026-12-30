import { useEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/** New pages open at the top (or at their #hash); back/forward keeps the browser's position. */
export function ScrollManager() {
  const { pathname } = useLocation()
  const navigationType = useNavigationType()

  useEffect(() => {
    const target = window.location.hash ? document.getElementById(window.location.hash.slice(1)) : null
    if (target) {
      target.scrollIntoView({ behavior: 'instant' })
    } else if (navigationType !== 'POP') {
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    // Only page changes matter; in-page anchors are left to the browser.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])

  return null
}
