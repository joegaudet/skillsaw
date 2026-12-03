// skillsaw site: the theme toggle, the tabs, the copy buttons and the livery control.
// The file loads in <head>, so the pinned theme applies before the first paint.
;(function () {
  var root = document.documentElement
  var KEY = 'skillsaw-theme'

  // A page from file:// or a private window can refuse storage.
  function stored() {
    try {
      return localStorage.getItem(KEY)
    } catch (e) {
      return null
    }
  }

  var pinned = stored()
  if (pinned === 'light' || pinned === 'dark') root.dataset.theme = pinned

  function theme() {
    return (
      root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    )
  }

  function themeToggle(button) {
    function show() {
      var next = theme() === 'dark' ? 'light' : 'dark'
      button.textContent = next === 'dark' ? 'Dark' : 'Light'
      button.setAttribute('aria-label', 'Change to the ' + next + ' theme')
    }
    button.addEventListener('click', function () {
      root.dataset.theme = theme() === 'dark' ? 'light' : 'dark'
      try {
        localStorage.setItem(KEY, root.dataset.theme)
      } catch (e) {
        // The theme then applies to this page only.
      }
      show()
    })
    show()
  }

  // Tabs: the arrow keys move between the tabs, as the ARIA pattern says.
  function tabs(box) {
    var list = box.querySelector('[role="tablist"]')
    var buttons = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'))
    function select(button, focus) {
      buttons.forEach(function (b) {
        var on = b === button
        b.setAttribute('aria-selected', String(on))
        b.tabIndex = on ? 0 : -1
        document.getElementById(b.getAttribute('aria-controls')).hidden = !on
      })
      if (focus) button.focus()
    }
    buttons.forEach(function (button, i) {
      button.addEventListener('click', function () {
        select(button)
      })
      button.addEventListener('keydown', function (event) {
        var step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
        if (!step) return
        event.preventDefault()
        select(buttons[(i + step + buttons.length) % buttons.length], true)
      })
    })
    select(list.querySelector('[aria-selected="true"]') || buttons[0])
  }

  // The clipboard API needs a secure context and a permission. The old command is the fallback.
  function copyText(text) {
    function fallback() {
      var area = document.createElement('textarea')
      area.value = text
      area.style.position = 'fixed'
      area.style.opacity = '0'
      document.body.appendChild(area)
      area.select()
      var ok = document.execCommand('copy')
      area.remove()
      return ok ? Promise.resolve() : Promise.reject(new Error('copy failed'))
    }
    if (navigator.clipboard && window.isSecureContext)
      return navigator.clipboard.writeText(text).catch(fallback)
    return fallback()
  }

  function copyButton(button) {
    button.addEventListener('click', function () {
      var code = button.closest('[data-copy-block]').querySelector('code')
      copyText(code.textContent.trim()).then(
        function () {
          button.textContent = 'Copied'
        },
        function () {
          button.textContent = 'Select the text'
        },
      )
      setTimeout(function () {
        button.textContent = 'Copy'
      }, 1600)
    })
  }

  // The livery control sets one custom property. The CSS makes each tint from it.
  function livery(box) {
    var preview = box.querySelector('.livery-preview')
    var name = box.querySelector('[data-livery-name]')
    var picker = box.querySelector('[data-livery-accent]')
    var swatches = Array.prototype.slice.call(box.querySelectorAll('[data-accent]'))
    function show(accent) {
      var text = name.value.trim() || 'Your project'
      preview.style.setProperty('--pick', accent)
      picker.value = accent
      swatches.forEach(function (s) {
        s.setAttribute('aria-pressed', String(s.dataset.accent === accent))
      })
      box.querySelector('[data-livery-shown]').textContent = text
      box.querySelector('[data-livery-initial]').textContent = text.charAt(0).toUpperCase()
      // Keep the command safe to paste: no character that a shell reads in double quotes.
      box.querySelector('[data-livery-command]').textContent =
        'npx @skillsaw/cli livery set --name "' +
        text.replace(/["\\$`!]/g, '') +
        '" --accent "' +
        accent +
        '"'
    }
    name.addEventListener('input', function () {
      show(picker.value)
    })
    picker.addEventListener('input', function () {
      show(picker.value)
    })
    swatches.forEach(function (s) {
      s.addEventListener('click', function () {
        show(s.dataset.accent)
      })
    })
    show(picker.value)
  }

  document.addEventListener('DOMContentLoaded', function () {
    var each = function (selector, fn) {
      Array.prototype.forEach.call(document.querySelectorAll(selector), fn)
    }
    each('[data-theme-toggle]', themeToggle)
    each('[data-tabs]', tabs)
    each('[data-copy]', copyButton)
    each('[data-livery]', livery)
  })
})()
