import type { Sound } from './audio.ts'
import './movie.css'

const media = import.meta.env.BASE_URL + 'cinematics/'

export function playMovie(kind:'opening'|'ending', sound:Sound, onDone:()=>void) {
  const opening=kind==='opening'
  const question=opening
    ? '당신이 직접 창조하고 키운 생명에게 가격이 매겨진다면, 당신은 어떤 선택을 하시겠습니까?'
    : '생명을 창조할 수 있다고 해서, 그 생명을 소유할 권리까지 갖는 것일까요?'
  const dialog=document.createElement('section')
  dialog.className='cinema movie '+kind
  dialog.dataset.movie=kind
  dialog.setAttribute('role','dialog')
  dialog.setAttribute('aria-modal','true')
  dialog.setAttribute('aria-label',opening?'최초의 생명':'다음 세계를 향해')
  dialog.setAttribute('aria-describedby','movie-question')
  dialog.innerHTML=`
    <video muted playsinline preload="auto" aria-hidden="true" disablepictureinpicture></video>
    <audio preload="auto"></audio>
    <header>
      <span>OpenAI AI 생성 내레이션</span>
      <button type="button" data-movie-mute aria-label="내레이션 음소거"></button>
      <button type="button" data-movie-skip>건너뛰기 <kbd>Esc</kbd></button>
    </header>
    <p id="movie-question">${question}</p>`
  const video=dialog.querySelector('video')!
  const voice=dialog.querySelector('audio')!
  const mute=dialog.querySelector<HTMLButtonElement>('[data-movie-mute]')!
  const skip=dialog.querySelector<HTMLButtonElement>('[data-movie-skip]')!
  const controller=new AbortController()
  const {signal}=controller
  let timer=0

  document.getElementById('interface')!.replaceChildren(dialog)
  skip.focus({preventScroll:true})
  sound.setMovieActive(true)

  function cleanup(){
    if(signal.aborted)return
    controller.abort()
    clearTimeout(timer)
    for(const player of [video,voice]){
      player.pause()
      player.removeAttribute('src')
      player.load()
    }
    dialog.remove()
    sound.setMovieActive(false)
  }
  function finish(){
    if(signal.aborted)return
    cleanup()
    onDone()
  }
  // A hanging request, unlike a decoder failure, may never emit an error.
  function watchdog(){
    clearTimeout(timer)
    if(!document.hidden)timer=window.setTimeout(finish,5000)
  }
  function setMute(muted:boolean){
    voice.muted=muted
    mute.setAttribute('aria-pressed',String(muted))
    mute.textContent=muted?'음성 꺼짐':'음성 켜짐'
  }
  function sync(){
    if(voice.readyState && !voice.ended && Math.abs(video.currentTime-voice.currentTime)>.15){
      voice.currentTime=Math.min(video.currentTime,voice.duration)
    }
  }
  function narrate(){
    if(signal.aborted||voice.ended||voice.muted||video.paused||document.hidden)return
    sync()
    void voice.play().catch(()=>{
      if(!signal.aborted && !video.paused && !document.hidden && video.readyState>=3)setMute(true)
    })
  }
  function play(){
    watchdog()
    if(!document.hidden)void video.play().catch(()=>{if(!document.hidden)finish()})
  }

  voice.volume=sound.narrationVolume
  mute.disabled=voice.volume===0
  setMute(mute.disabled)
  mute.addEventListener('click',()=>{
    setMute(!voice.muted)
    if(!voice.muted)narrate()
  },{signal})
  skip.addEventListener('click',finish,{signal})
  window.addEventListener('keydown',event=>{
    if(event.key==='Escape'||(event.key==='Enter'&&document.activeElement!==mute)){
      event.preventDefault()
      event.stopImmediatePropagation()
      if(!event.repeat)finish()
    }else if(event.key==='Tab'){
      event.preventDefault()
      if(document.activeElement===skip&&!mute.disabled)mute.focus()
      else skip.focus()
    }
  },{capture:true,signal})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      clearTimeout(timer)
      voice.pause()
      video.pause()
    }else play()
  },{signal})
  voice.addEventListener('error',()=>{
    setMute(true)
    mute.disabled=true
  },{signal})
  video.addEventListener('playing',narrate,{signal})
  video.addEventListener('waiting',()=>voice.pause(),{signal})
  video.addEventListener('timeupdate',()=>{
    watchdog()
    if(!voice.paused)sync()
  },{signal})
  video.addEventListener('error',finish,{signal})
  video.addEventListener('ended',finish,{signal})
  voice.src=media+kind+'-narration.mp3'
  video.src=media+(opening?'opening':'ending-teaser')+'.mp4'
  play()
  return cleanup
}
