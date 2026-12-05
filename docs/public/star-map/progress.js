(() => {
  const storageKey = 'lllidan.star-map.progress'
  const stars = new Map(Array.from(document.querySelectorAll('.star-link'), star => [star.id, star]))
  const resume = document.querySelector('[data-resume]')
  const resumeTitle = document.querySelector('[data-resume-title]')
  const storageNote = document.querySelector('[data-storage-note]')
  let opened = new Set()
  let last = null

  function readProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey))
      opened = new Set(Array.isArray(saved?.opened) ? saved.opened.filter(id => stars.has(id)) : [])
      last = stars.has(saved?.last) ? saved.last : null
      storageNote.hidden = false
    } catch {
      storageNote.hidden = true
    }
  }

  function renderProgress() {
    for (const [id, star] of stars) {
      const isOpened = opened.has(id)
      star.classList.toggle('is-opened', isOpened)
      star.querySelector('.star-status').hidden = !isOpened
    }

    const previous = stars.get(last)
    resume.hidden = !previous
    if (previous) {
      resume.href = previous.href
      resumeTitle.textContent = previous.querySelector('.star-title').textContent
    }
  }

  function syncProgress() {
    readProgress()
    renderProgress()
  }

  function remember(star) {
    readProgress()
    opened.add(star.id)
    last = star.id
    try {
      localStorage.setItem(storageKey, JSON.stringify({ opened: [...opened], last }))
    } catch {
      storageNote.hidden = true
    }
    renderProgress()
  }

  for (const star of stars.values()) {
    star.addEventListener('click', () => remember(star))
    star.addEventListener('auxclick', event => {
      if (event.button === 1) remember(star)
    })
  }
  window.addEventListener('pageshow', syncProgress)
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) syncProgress()
  })
  syncProgress()
})()
