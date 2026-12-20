import { subject } from './korean.ts'
import { affinities, randomStream, stage, type Being, type World } from './engine.ts'
import { epilogues, memories, role, whispers } from './story.ts'
import { creatorPortrait } from './art/creator.ts'
import { canvas, ellipse, glow, star } from './art/paint.ts'
import './cinematics.css'

type Tone = 'echo' | 'night' | 'dawn' | 'signal'
export type Beat = {
  shot?: 'void'|'creator'|'planet'|'core'|'birth'|'zero'|'signal'|'harvest'
  heading?: string
  seconds: number
  tone: Tone
  line: string
  speaker?: string
  cast?: Being[]
  memory?: boolean
}

const credits = { control: 'THE GOD', freedom: 'THE FREEDOM', rescue: 'THE FIRST FAMILY' }

const adventureCredits = {
  control: {title:'신', credit:'THE GOD'},
  freedom: {title:'유산', credit:'THE LEGACY'},
  rescue: {title:'최초의 가족', credit:'THE FIRST FAMILY'},
}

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
    { seconds: 7, tone: 'dawn', cast: companions, line: `세 손이 나를 붙잡았다. 가장 먼저 태어난 ${subject(first.name)} 내게 이름을 주었다.` },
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

// Only flashbacks may show companions whose contract separated them from the party.
function lastNight(world: World): Beat[] {
  const sold = world.sold
  const party = world.party
  const first = world.beings[0]
  const names = sold.map(b => b.name).join(' · ')
  const freed = world.actionSoldGroup?.filter(actor => actor.state === 'rescued')
    .map(actor => world.beings[actor.slot].name)
  const lastTalk = party.flatMap(b => b.memories).findLast(m => m.event==='talk' && m.line)?.line
  const memory: Beat = sold.length ? {
    seconds: 5, tone: 'echo', memory: true, cast: sold, speaker: '셋째 날의 계약',
    line: names + '\n장부를 덮었다. 놓아 버린 손의 온기가 아직 남아 있었다.',
  } : {
    seconds: 5, tone: 'echo', memory: true, cast: [{...first, xp:0}], speaker: first.name,
    line: world.journal[0] || '“' + whispers[0] + '”',
  }
  const echo: Beat = sold.length ? {
    seconds:5, tone:'echo', memory:true, speaker:'마지막 사슬', cast:sold,
    line:freed?.length ? freed.join(' · ') + '\n내가 이름을 불러 사슬을 풀어 주던 순간, 눈이 마주쳤다.' :
      '계약서의 이름을 지워 보았다.\n그날의 이별까지 지워지지는 않았다.',
  } : {
    seconds: 5, tone: 'echo', memory: true, cast: party,
    speaker: '함께 걸었던 길', line: lastTalk || world.journal[1] || '우리의 첫날은 발자국을 세는 일로 시작했다.',
  }
  const nextWorld = world.ending==='rescue'
    ? '새 행성에서 세 아이가 함께 자랄 집을 고른다.'
    : world.ending==='control'
    ? '저 별의 힘을 거두면 더 강한 군대를 빚을 수 있다.'
    : '간직한 DNA로 저 별에서 더 강한 다음 세대를 빚으려 한다.'
  const signal: Beat[] = [
    {seconds: 6, tone:'night', shot:'zero', heading:'LIFE CORE: 0.00%',
      line:world.ending==='rescue' ? '첫 행성의 마지막 빛이 꺼졌다.\n우리는 각자의 DNA와 함께한 기억, 서로의 이름을 품고 별을 떠났다.' :
        '첫 행성의 마지막 빛이 꺼졌다.\n그곳에 더는 어떤 생명도 살 수 없다.'},
    {seconds: 5, tone:'signal', shot:'signal', heading:'새로운 생명 신호',
      line:'생명 에너지가 가득한 행성. 이미 누군가 살고 있다.\n'+nextWorld},
    {seconds: 7, tone:'signal', shot:'harvest', heading:'LIFE ZERO II — THE LIFE HARVESTER',
      line:'최초의 행성은 죽었다.\n하지만 생명의 이야기는 끝나지 않았다.\n새로운 행성, 새로운 진화.\n이번에는 생명을 지킬 것인가, 이용할 것인가.'},
  ]
  if(world.ending==='rescue') return [
    memory,
    {seconds:5, tone:'night', shot:'creator', speaker:'창조주', line:'이제 내 명령을 따르지 않아도 돼.'},
    {seconds:4, tone:'dawn', cast:[first], speaker:first.name, line:'알아요.'},
    {seconds:5, tone:'dawn', line:'세 갈래로 멀어지던 발소리.\n한참 뒤, 하나씩 다시 가까워졌다.'},
    {seconds:4, tone:'dawn', shot:'creator', speaker:'창조주', line:'그런데 왜 돌아온 거야?'},
    {seconds:5, tone:'dawn', cast:party, speaker:first.name, line:'이번에는 우리가 당신을 선택했으니까요.'},
    {seconds:6, tone:'dawn', heading:credits.rescue, line:'당신은 생명을 만들었다.\n생명은 당신에게 가족이 무엇인지 가르쳐 주었다.'},
    ...signal,
  ]
  if(world.ending==='control') return [
    memory,
    {seconds:5, tone:'night', shot:'creator', speaker:'창조주', line:'이제 누구도 길을 잃지 않을 거야.\n내가 모든 길을 정해 줄 테니까.'},
    {seconds:5, tone:'night', cast:party.length?party:undefined, line:party.length ? '걷자고 하자 한 치의 망설임도 없이 걸었다.\n멈추자고 하자 숨까지 참았다.' : '비어 버린 정원에 바람을 불렀다.\n내가 시킨 만큼만 나뭇잎이 흔들렸다.'},
    echo,
    {seconds:5, tone:'night', shot:'creator', speaker:'창조주', line:'한 세대의 힘을 다음 세대에 물려줘.\n새 행성을 차지할 때마다 더 강해져야 해.'},
    {seconds:5, tone:'night', cast:party.length?party:undefined, line:'이름이 있던 자리에 전투력을 적었다.\n세상에는 다시 내 목소리만 남았다.'},
    {seconds:5, tone:'night', heading:credits.control, line:'You created life.\nThen took its freedom away.'},
    ...signal,
  ]
  return [
    memory,
    {seconds:5, tone:'night', shot:'creator', speaker:'창조주', line:'이제 너희는 자유야.\n난 이 별을 떠나지만, 너희가 갈 길은 정하지 않을게.'},
    {seconds:5, tone:'night', cast:party.length?party:undefined, line:party.length ? '내가 떠날 때까지 손을 흔들어 주었다.\n기다려 달라는 말은 차마 못 했다.' : '대답은 들리지 않았다.\n나는 세 이름을 송신기에 남기고 혼자 떠났다.'},
    echo,
    {seconds:5, tone:'night', shot:'zero', speaker:'마지막 교신', line:'별은 더 이상 생명을 지탱할 수 없었다.\n그곳에 남겨진 생명은 모두 숨을 거뒀다.'},
    {seconds:5, tone:'night', shot:'creator', speaker:'창조주', line:'세 아이의 DNA를 간직했다.\n다음 세대는 이 아이들보다 강하게 태어나도록.'},
    {seconds:5, tone:'night', heading:adventureCredits.freedom.credit, line:'세 이름을 불러 보았다.\n기록에는 목소리가 없었다.'},
    ...signal,
  ]
}

function starlight() {
  const pen = canvas(1600, 790)
  const random = randomStream(613)
  glow(pen, 490, 230, 580, '#44629962', 340)
  glow(pen, 1110, 295, 410, '#62407d64', 250)
  for(let i=0; i<1960; i++){
    const x = random()*1600
    const y = i%3 ? random()*790 : 420-x*.21 + (random() + random() - 1)*160
    const radius = .2 + random()**5*1.5
    ellipse(pen,x,y,radius,radius,i%3 ? '#aad8ffba' : '#ffe7bf8a')
    if(i%67===0) {
      glow(pen,x,y,23,'#7b93ee73')
      star(pen,x,y,4 + radius*2,'#fff5d6')
    }
  }
  return pen.canvas
}

type Movie = {
  label: string
  credit: string
  ending?: keyof typeof credits
  creator?: 'male'|'female'
}
type Paint = (being: Being, canvas: HTMLCanvasElement) => void

export function playCinema(
  host: HTMLElement,
  world: World,
  paint: Paint,
  audio: (beat: number) => void,
  done: () => void,
): () => void {
  const ending = world.ending
  if (!ending || ending === 'defeat') return () => {}
  return playSequence(host, world.adventure ? lastNight(world) : beats(world), {
    ending, label: world.adventure ? adventureCredits[ending].title : epilogues[ending].title,
    credit: world.adventure ? adventureCredits[ending].credit : credits[ending],
    creator: world.adventure ? world.creator : undefined,
  }, paint, audio, done)
}

export function playSequence(host: HTMLElement, sequence: Beat[], film: Movie,
  paint: Paint | undefined, audio: (beat: number)=>void, done: ()=>void) {
  const movie = document.createElement('section')
  const previousFocus = document.activeElement
  const existing = [...host.children].filter((el): el is HTMLElement => el instanceof HTMLElement)
  const wasInert = existing.map(el => el.inert)
  existing.forEach(el => { el.inert = true })
  movie.className = 'cinema'
  if(film.ending) movie.dataset.ending = film.ending
  if(film.creator) movie.classList.add('first-life-film')
  if(!film.ending) movie.classList.add('opening')
  movie.setAttribute('role','dialog')
  movie.setAttribute('aria-modal','true')
  movie.setAttribute('aria-label',film.label)
  movie.innerHTML = `<div class="cinema-scene">
    <div class="cinema-stage" aria-hidden="true">
      ${film.creator ? '<div class="cinema-world"></div><div class="cinema-sun"><i></i><i></i><i></i></div>' : ''}<div class="cinema-orb"></div><div class="cinema-cast"></div></div>
    <div class="cinema-caption"><div class="cinema-type"></div><h2></h2>
    <div class="cinema-words" aria-live="polite"><small></small><p></p></div></div>
  </div>
  <div class="cinema-controls">
    <button type="button" data-cinema="next">다음 장면 <kbd>Enter</kbd></button>
    <button type="button" data-cinema="skip">건너뛰기 <kbd>Esc</kbd></button>
  </div>`
  if(film.creator) movie.querySelector('.cinema-world')!.append(starlight())
  const cast = movie.querySelector<HTMLElement>('.cinema-cast')!
  const scene = movie.querySelector<HTMLElement>('.cinema-scene')!
  const speaker = movie.querySelector('small')!
  const line = movie.querySelector('p')!
  movie.querySelector<HTMLElement>('.cinema-type')!.textContent = film.credit
  const nextButton = movie.querySelector<HTMLButtonElement>('[data-cinema=next]')!
  const skipButton = movie.querySelector<HTMLButtonElement>('[data-cinema=skip]')!
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  movie.querySelector('h2')!.textContent = film.label
  host.append(movie)
  nextButton.focus({ preventScroll: true })
  let index = -1
  let timer: number | undefined
  let closed = false
  let remaining = 0
  let deadline = 0

  function schedule() {
    if(document.hidden) return
    deadline = performance.now() + remaining
    timer = window.setTimeout(next, remaining)
  }
  function onVisibility(){
    if(document.hidden) {
      window.clearTimeout(timer)
      remaining = Math.max(0,deadline-performance.now())
    } else schedule()
  }
  document.addEventListener('visibilitychange',onVisibility)

  function cleanup() {
    if (closed) return
    closed = true
    window.clearTimeout(timer)
    document.removeEventListener('keydown', keys, true)
    document.removeEventListener('visibilitychange',onVisibility)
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
    movie.dataset.shot = beat.shot ?? (beat.cast?.length ? 'portrait' : 'landscape')
    if(film.creator) movie.querySelector('h2')!.textContent = beat.heading ?? ''
    scene.style.setProperty('--shot-time', beat.seconds + 's')
    speaker.textContent = beat.memory ? `기억 · ${beat.speaker}` : beat.speaker ?? ''
    line.textContent = beat.line
    const figures = (beat.cast ?? []).map(being => {
      const figure = document.createElement('figure')
      const canvas = document.createElement('canvas')
      const name = document.createElement('figcaption')
      canvas.width = film.creator ? 640 : 400
      canvas.height = film.creator ? 580 : 600
      name.textContent = being.name + ' · ' + role[being.job].name
      figure.style.setProperty('--portrait-hue', affinities[being.dna.affinity].color)
      figure.append(canvas, name)
      paint?.(being, canvas)
      return figure
    })
    if(film.creator && beat.shot === 'creator'){
      const figure = document.createElement('figure')
      const portrait = document.createElement('img')
      portrait.src = creatorPortrait(film.creator)
      figure.append(portrait)
      figures.push(figure)
    }
    cast.dataset.wide = String(figures.length > 1)
    cast.replaceChildren(...figures)
    if (!reduced.matches) {
      scene.getAnimations().forEach(animation => animation.cancel())
      for(const item of scene.querySelectorAll('.cinema-world,.cinema-sun,.cinema-caption')){
        item.getAnimations().forEach(animation => { animation.currentTime = 0 })
      }
      scene.animate([{ opacity: .45, scale: '1.025' }, { opacity: 1, scale: '1' }], { duration: 600, easing: 'ease-out' })
    }
    if (index === sequence.length - 1) nextButton.firstChild!.textContent = film.ending ? '결말 보기 ' : '생명 빚기 '
    audio(index)
    remaining = beat.seconds * 1000
    schedule()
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
