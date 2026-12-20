import { emblem, icon } from './icons.ts'
import { creatorPortrait } from './art/creator.ts'
import { playSequence, type Beat } from './cinematics.ts'
import type { Cue } from './audio.ts'
import './prologue.css'

// These lights sit over the portal in the team's original sanctuary painting.
const embers = Array.from({length: 36}, (_, n) =>
  `<i style="left:${(n * 293 + 37) % 1600}px;top:${(n * 179 + 30) % 900}px;animation-delay:-${n * 1.23}s"></i>`
).join('')

export function titleScreen(canContinue: boolean, select = false) {
  const selectBody = (id: 'female'|'male', label: string) =>
    `<button type="button" data-act="creator:${id}"><img src="${creatorPortrait(id)}" alt=""><span>${label} 창조주</span></button>`
  const menu = `<div class="origin-logo">
      ${emblem}
      <h1>LIFE ZERO</h1>
      <p>최초의 생명</p>
      <nav aria-label="시작 메뉴">
        <button type="button" data-act="start">새 게임</button>
        <button type="button" data-act="continue" ${canContinue ? '' : 'disabled'}>이어하기</button>
        <button type="button" data-act="settings">설정</button>
      </nav>
    </div>
    <small>CAMPUS WAR 2026　·　C12</small>`
  const selection = select ? `<section class="origin-choice">
      <div class="kicker">THE FIRST LIFE</div>
      <h2>당신은 어떤 모습으로 기억될까요?</h2>
      <div>${selectBody('male','남성')}${selectBody('female','여성')}</div>
      <p>어느 모습이든 같은 힘을 지닙니다.${canContinue?' 선택하면 이전 여정이 새 기록으로 바뀝니다.':''}</p>
      <button type="button" class="quiet" data-act="title-back">돌아가기</button>
    </section>` : ''
  return `<div class="origin">
      <div class="origin-sky" aria-hidden="true"><div class="origin-mist"></div><div class="origin-star"></div></div>
      <div class="origin-motes" aria-hidden="true">${embers}</div>
      ${select ? selection : menu}
    </div>`
}

export function settingsScreen(volume: number, wasd: boolean, shake: boolean, music=100) {
  return `<div class="shade origin-settings">
    <section class="panel modal" role="dialog" aria-modal="true" aria-label="설정">
      <h2>설정</h2>
      <button type="button" class="round" data-act="close" aria-label="닫기">${icon('close')}</button>
      <label for="volume">전체 음량
        <input type="range" min="0" max="100" value="${volume}" id="volume">
        <output for="volume" id="volume-value">${volume}%</output>
      </label>
      <label for="music">음악
        <input type="range" min="0" max="100" value="${music}" id="music">
        <output for="music" id="music-value">${music}%</output>
      </label>
      <div>조작 방식
        <button type="button" data-act="preset:mouse" aria-pressed="${!wasd}">마우스 이동</button>
        <button type="button" data-act="preset:wasd" aria-pressed="${wasd}">WASD 이동</button>
      </div>
      <div>화면 흔들림
        <button type="button" data-act="shake" aria-pressed="${shake}">${shake?'켜짐':'꺼짐'}</button>
      </div>
      <button type="button" data-act="close" class="primary"><span>확인</span></button>
    </section>
  </div>`
}

const creation: Beat[] = [
  { seconds: 3.5, tone: 'echo', shot: 'void', line: '시간도, 죽음도 없던 때.\n깨어 있는 의식은 오직 하나였다.' },
  { seconds: 3.5, tone: 'echo', shot: 'creator', speaker: '창조주', line: '나는 오랫동안 내 목소리만 들었다.\n그날, 낯선 심장 소리가 들렸다.' },
  { seconds: 4, tone: 'night', shot: 'planet', line: '소리의 끝에 죽어 가는 별이 있었다.\n갈라진 땅 아래, 작은 빛이 뛰고 있었다.' },
  { seconds: 4, tone: 'dawn', shot: 'core', heading: 'LIFE CORE', line: '별이 품은 생명의 힘.\n한번 나누어 주면 다시 채울 수 없다.' },
  { seconds: 4, tone: 'dawn', shot: 'birth', speaker: '창조주', line: '심장이 세 번 뛰었다.\n손바닥 위에, 서로 다른 세 빛이 눈을 떴다.' },
]

export function playOpening(host: HTMLElement, creator: 'male'|'female', audio:(cue:Cue)=>void, done:()=>void) {
  const cues: Cue[] = ['interact', 'work', 'danger', 'heal', 'birth']
  return playSequence(host, creation, { creator, label:'최초의 생명', credit:'THE FIRST LIFE' },
    undefined, index => audio(cues[index]), done)
}
