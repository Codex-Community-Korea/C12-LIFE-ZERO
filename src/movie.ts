import type { Sound } from './audio.ts'
import './movie.css'

const media = import.meta.env.BASE_URL + 'cinematics/'
let stopMovie:(()=>void)|undefined

export function playMovie(kind:'opening'|'ending', sound:Sound, onDone:()=>void) {
  stopMovie?.()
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
      <label>전체 음량
        <input id="volume" type="range" min="0" max="100" aria-label="전체 음량">
        <output id="volume-value" for="volume"></output>
      </label>
      <button type="button" data-movie-mute aria-label="내레이션 음소거"></button>
      <button type="button" data-movie-skip>건너뛰기 <kbd>Esc</kbd></button>
    </header>
    <p id="movie-question">${question}</p>`
  const video=dialog.querySelector('video')!
  const voice=dialog.querySelector('audio')!
  const volume=dialog.querySelector<HTMLInputElement>('#volume')!
  const mute=dialog.querySelector<HTMLButtonElement>('[data-movie-mute]')!
  const skip=dialog.querySelector<HTMLButtonElement>('[data-movie-skip]')!
  const controller=new AbortController()
  const {signal}=controller
  let timer=0
  let speaking=false
  let spoken=false
  let waiting=true
  video.loop=voice.loop=false
  stopMovie=cleanup

  document.getElementById('interface')!.replaceChildren(dialog)
  skip.focus({preventScroll:true})
  sound.setMovieActive(true)

  function cleanup(){
    if(signal.aborted)return
    controller.abort()
    stopMovie=undefined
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
  function pauseVoice(){
    speaking=false
    voice.pause()
  }
  function narrate(){
    if(signal.aborted||spoken||waiting||video.paused||document.hidden||!Number.isFinite(voice.duration))return
    // Both MP3s end before their movie. Calling play() at EOF starts at zero.
    const time=video.currentTime
    if(voice.ended||time>=voice.duration||voice.currentTime>=voice.duration){
      spoken=true
      pauseVoice()
      return
    }
    if(voice.muted&&voice.paused)return
    // Follow the movie forward only. Never repeat syllables to correct drift.
    if(time-voice.currentTime>.15&&!voice.seeking)voice.currentTime=time
    if(speaking||!voice.paused||voice.muted)return
    speaking=true
    void voice.play().catch(()=>{
      if(!signal.aborted&&speaking&&!video.paused&&!document.hidden){
        speaking=false
        muted=true
        setMute(true)
      }
    })
  }
  function play(){
    watchdog()
    if(!document.hidden)void video.play().catch(()=>{if(!document.hidden)finish()})
  }

  // The existing settings listener persists the master volume. Mute is local to this clip.
  let muted=false
  function updateVolume(){
    voice.volume=volume.valueAsNumber/100
    mute.disabled=voice.volume===0
    setMute(muted||mute.disabled)
    // Keep a running track on its original timeline even while inaudible.
    if(!voice.muted)narrate()
  }
  volume.value=String(Math.round(sound.narrationVolume*100))
  volume.disabled=!sound.enabled
  dialog.querySelector('output')!.value=volume.value+'%'
  volume.addEventListener('input',updateVolume,{signal})
  updateVolume()
  mute.addEventListener('click',()=>{
    muted=!voice.muted
    updateVolume()
  },{signal})
  skip.addEventListener('click',finish,{signal})
  window.addEventListener('keydown',event=>{
    if(event.key==='Escape'||(event.key==='Enter'&&document.activeElement===skip)){
      event.preventDefault()
      event.stopImmediatePropagation()
      if(!event.repeat)finish()
    }else if(event.key==='Tab'){
      event.preventDefault()
      const controls=[volume,mute,skip].filter(el=>!el.disabled)
      const index=controls.findIndex(el=>el===document.activeElement)
      controls[(index+controls.length+(event.shiftKey?-1:1))%controls.length].focus()
    }
  },{capture:true,signal})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      clearTimeout(timer)
      pauseVoice()
      video.pause()
    }else play()
  },{signal})
  voice.addEventListener('error',()=>{
    spoken=true
    setMute(true)
    volume.disabled=true
    mute.disabled=true
  },{signal})
  voice.addEventListener('ended',()=>{spoken=true},{signal})
  voice.addEventListener('loadedmetadata',narrate,{signal})
  video.addEventListener('playing',()=>{waiting=false;narrate()},{signal})
  video.addEventListener('pause',pauseVoice,{signal})
  video.addEventListener('waiting',()=>{waiting=true;pauseVoice()},{signal})
  video.addEventListener('timeupdate',()=>{
    watchdog()
    if(speaking)narrate()
  },{signal})
  video.addEventListener('error',finish,{signal})
  video.addEventListener('ended',finish,{signal})
  voice.src=media+kind+'-narration.mp3'
  video.src=media+(opening?'opening':'ending-teaser')+'.mp4'
  play()
  return cleanup
}
