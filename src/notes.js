// The inner sleeve. Plain page, plain scrolling, everything in one place.
export function notes(button, el) {
  const shut = document.getElementById('close-notes')
  const others = [document.querySelector('.bar'), document.getElementById('stage')]
  const open = () => {
    el.hidden = false
    el.getBoundingClientRect()
    el.classList.add('open')
    el.scrollTop = 0
    others.forEach((o) => (o.inert = true))
    document.documentElement.style.overflow = 'hidden'
    shut.focus({ preventScroll: true })
  }
  const close = () => {
    el.classList.remove('open')
    others.forEach((o) => (o.inert = false))
    document.documentElement.style.overflow = ''
    button.focus({ preventScroll: true })
    setTimeout(() => !el.classList.contains('open') && (el.hidden = true), 800)
  }
  button.onclick = open
  shut.onclick = close
  addEventListener('keydown', (e) => e.key === 'Escape' && el.classList.contains('open') && !document.body.classList.contains('flat') && close())
}
