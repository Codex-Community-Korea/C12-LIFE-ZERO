import { affinities, stage, type Being, type World } from './engine.ts'
import { epilogues, memories, role, whispers } from './story.ts'
import './cinematics.css'

type Tone = 'echo' | 'night' | 'dawn' | 'signal'
type Beat = {
  seconds: number
  tone: Tone
  line: string
  speaker?: string
  cast?: Being[]
  memory?: boolean
}

const credits = { control: 'THE GOD', freedom: 'THE FREEDOM', rescue: 'THE FIRST FAMILY' }

function beats(world: World): Beat[] {
  const first = world.beings[0]
  const companions = world.party
  const memory = { ...first, xp: Math.min(first.xp, 1) }
  const opening: Beat = {
    seconds: 6, tone: 'echo', cast: [memory], memory: true, speaker: first.name,
    line: '“' + whispers[0] + '”',
  }
  const recall: Beat = {
    seconds: 7, tone: 'echo', cast: [memory], memory: true, speaker: first.name,
    line: '“' + memories[first.dna.personality][Math.min(1, stage(memory))] + '”',
  }
  const signal: Beat = {
    seconds: 7, tone: 'signal', speaker: '먼 궤도에서 수신된 신호',
    line: '“거기에도 생명이 있나요?”',
  }
  if (world.ending === 'control') return [
    opening,
    { seconds: 7, tone: 'night', line: '나는 무너진 왕좌에 앉아 다시 계절을 돌렸다.' },
    { seconds: 7, tone: 'night', cast: companions, line: '꽃은 시들지 않고, 누구도 나를 떠나지 않았다.' },
    recall,
    { seconds: 8, tone: 'night', cast: [first], speaker: '창조주', line: `“${first.name}, 오늘은 뭘 하고 싶니?”` },
    { seconds: 7, tone: 'night', cast: [first], line: '처음으로 내가 답을 정해 주지 않았다. 아이는 해가 질 때까지 가만히 서 있었다.' },
    signal,
  ]
  if (world.ending === 'rescue') return [
    opening,
    { seconds: 7, tone: 'night', line: '권능과 함께 내가 흩어지던 순간, 누군가 내 손을 붙잡았다.' },
    recall,
    { seconds: 7, tone: 'dawn', cast: companions, line: `세 손이 나를 붙잡았다. 가장 먼저 태어난 ${first.name}이 내게 이름을 주었다.` },
    { seconds: 8, tone: 'dawn', cast: [first], speaker: first.name, line: '“이제 당신도 우리와 같은 생명이에요.”' },
    { seconds: 7, tone: 'dawn', cast: companions, line: '가슴 한가운데서 낯선 것이 뛰었다. 우리는 손을 잡고 처음 맞는 아침을 걸었다.' },
    signal,
  ]
  return [
    opening,
    { seconds: 7, tone: 'night', line: '내 손에서 마지막 빛이 흘러나갔다.' },
    recall,
    { seconds: 7, tone: 'dawn', cast: companions, line: '내가 사라지는 동안에도 들판에선 싹이 텄다.' },
    { seconds: 8, tone: 'dawn', cast: [first], speaker: first.name, line: '“어디로 갈까? 일단 바다를 보러 갈까?”' },
    { seconds: 7, tone: 'dawn', cast: companions, line: '내가 만든 적 없는 길 위에 첫 발자국이 남았다.' },
    signal,
  ]
}

export function playCinema(
  host: HTMLElement,
  world: World,
  paint: (being: Being, canvas: HTMLCanvasElement) => void,
  audio: (beat: number) => void,
  done: () => void,
): () => void {
  const ending = world.ending
  if (!ending || ending === 'defeat') return () => {}
  const sequence = beats(world)
  const movie = document.createElement('section')
  const label = epilogues[ending]
  const credit = credits[ending]
  const previousFocus = document.activeElement
  const existing = [...host.children].filter((el): el is HTMLElement => el instanceof HTMLElement)
  const wasInert = existing.map(el => el.inert)
  existing.forEach(el => { el.inert = true })
  movie.className = 'cinema'
  movie.dataset.ending = ending
  movie.setAttribute('role','dialog')
  movie.setAttribute('aria-modal','true')
  movie.setAttribute('aria-label',label.title)
  movie.innerHTML = `<div class="cinema-scene">
    <div class="cinema-stage" aria-hidden="true"><div class="cinema-orb"></div><div class="cinema-cast"></div></div>
    <div class="cinema-caption"><div class="cinema-type"></div><h2></h2>
    <div class="cinema-words" aria-live="polite"><small></small><p></p></div></div>
  </div>
  <div class="cinema-controls">
    <button type="button" data-cinema="next">다음 장면 <kbd>Enter</kbd></button>
    <button type="button" data-cinema="skip">건너뛰기 <kbd>Esc</kbd></button>
  </div>`
  const cast = movie.querySelector<HTMLElement>('.cinema-cast')!
  const scene = movie.querySelector<HTMLElement>('.cinema-scene')!
  const speaker = movie.querySelector('small')!
  const line = movie.querySelector('p')!
  movie.querySelector<HTMLElement>('.cinema-type')!.textContent = credit
  const nextButton = movie.querySelector<HTMLButtonElement>('[data-cinema=next]')!
  const skipButton = movie.querySelector<HTMLButtonElement>('[data-cinema=skip]')!
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  movie.querySelector('h2')!.textContent = label.title
  host.append(movie)
  nextButton.focus({ preventScroll: true })
  let index = -1
  let timer: number | undefined
  let closed = false

  function cleanup() {
    if (closed) return
    closed = true
    window.clearTimeout(timer)
    document.removeEventListener('keydown', keys, true)
    movie.remove()
    existing.forEach((el, i) => { el.inert = wasInert[i] })
    if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true })
  }

  function finish() {
    if (closed) return
    cleanup()
    done()
  }

  function next() {
    if (closed) return
    window.clearTimeout(timer)
    const beat = sequence[++index]
    if (!beat) {
      finish()
      return
    }
    movie.dataset.beat = String(index + 1)
    movie.dataset.tone = beat.tone
    scene.style.setProperty('--shot-time', beat.seconds + 's')
    speaker.textContent = beat.memory ? `기억 · ${beat.speaker}` : beat.speaker ?? ''
    line.textContent = beat.line
    const figures = (beat.cast ?? []).map(being => {
      const figure = document.createElement('figure')
      const canvas = document.createElement('canvas')
      const name = document.createElement('figcaption')
      canvas.width = 400
      canvas.height = 600
      name.textContent = being.name + ' · ' + role[being.job].name
      figure.style.setProperty('--portrait-hue', affinities[being.dna.affinity].color)
      figure.append(canvas, name)
      paint(being, canvas)
      return figure
    })
    cast.dataset.wide = String(figures.length > 1)
    cast.replaceChildren(...figures)
    if (!reduced.matches) {
      scene.getAnimations().forEach(animation => animation.cancel())
      scene.animate([{ opacity: .45, scale: '1.025' }, { opacity: 1, scale: '1' }], { duration: 600, easing: 'ease-out' })
    }
    if (index === sequence.length - 1) nextButton.firstChild!.textContent = '결말 보기 '
    audio(index)
    timer = window.setTimeout(next, beat.seconds * 1000)
  }

  function keys(event: KeyboardEvent) {
    if (!['Tab', 'Enter', 'Escape', ' '].includes(event.key)) return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (event.repeat) return
    if (event.key === 'Escape') finish()
    else if (event.key === 'Tab') {
      const buttons = event.shiftKey ? [skipButton, nextButton] : [nextButton, skipButton]
      ;(document.activeElement === buttons[0] ? buttons[1] : buttons[0]).focus()
    } else if (document.activeElement === skipButton) finish()
    else next()
  }

  nextButton.addEventListener('click', next)
  skipButton.addEventListener('click', finish)
  document.addEventListener('keydown', keys, true)
  next()
  return cleanup
}
