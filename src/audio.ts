import { cueFile } from './assets.ts'

const tones = {
  step:[], select:[659], birth:[294,440,587,880], work:[330,494,659], forge:[185,740],
  deal:[220,196,138], attack:[147,55], defend:[220,440], heal:[494,659,988],
  danger:[110,117,55], defeat:[196,165,110,73], ending:[294,370,440,587], signal:[523,392,784],
  dash:[390], critical:[85,165,1175], impact:[104,50], skill:[262,392,698],
  phase:[73,98,147,208], evolve:[196,294,392,587,784], interact:[440,660],
}
export type Cue = keyof typeof tones
export type MusicMode = 'idle'|'title'|'birth'|'camp'|'merchant'|'ending'|'explore'|'combat'|'boss'

const percussion: Partial<Record<Cue,{ hz:number; gain:number; length:number }>> = {
  step:{hz:695,gain:.051,length:.16}, attack:{hz:2100,gain:.13,length:.12}, dash:{hz:3350,gain:.10,length:.19},
  impact:{hz:340,gain:.25,length:.21}, defend:{hz:1700,gain:.16,length:.16},
  critical:{hz:1530,gain:.22,length:.29}, forge:{hz:2700,gain:.12,length:.23},
  phase:{hz:240,gain:.22,length:.68},
}
const scores: Record<MusicMode,{ pulse:number; chords:number[][]; floor:number; cutoff:number }> = {
  title:{pulse:.54,floor:.03,cutoff:550,chords:[[38,45,50,57,64],[34,41,53,57,62],[29,36,48,55,60],[36,43,52,55,62]]},
  birth:{pulse:.45,floor:.017,cutoff:880,chords:[[50,57,62,66,69],[47,54,59,62,66],[43,50,59,62,69],[45,52,57,62,64]]},
  camp:{pulse:.56,floor:.033,cutoff:420,chords:[[41,48,53,60,64],[45,52,57,60,64],[43,50,55,59,62],[36,43,52,55,60]]},
  merchant:{pulse:.37,floor:.027,cutoff:210,chords:[[38,45,50,53,57],[39,46,51,55,58],[33,40,49,52,55],[34,41,50,53,57]]},
  ending:{pulse:.61,floor:.022,cutoff:545,chords:[[38,45,50,57,64],[34,41,53,57,62],[43,50,55,58,62],[41,48,53,57,60]]},
  idle:{pulse:.46,floor:.024,cutoff:540,chords:[[45,52,59,60,64],[41,48,55,57,60],[48,55,62,64,67],[43,50,57,59,62]]},
  explore:{pulse:.39,floor:.041,cutoff:730,chords:[[45,52,57,60,64],[48,55,60,64,67],[41,48,57,60,64],[43,50,55,59,62]]},
  combat:{pulse:.28,floor:.052,cutoff:360,chords:[[38,45,53,57,60],[34,41,50,53,57],[36,43,48,51,55],[33,40,46,52,57]]},
  boss:{pulse:.237,floor:.064,cutoff:224,chords:[[33,40,46,48,57],[32,39,46,47,56],[29,36,43,44,53],[31,38,44,46,55]]},
}
const freq = (midi:number) => 440*2**((midi-69)/12)

export class Sound {
  enabled=true
  private mode:MusicMode='idle'
  private intensity=0
  private context?:AudioContext
  private sample?:HTMLAudioElement
  private sampleSequence=0
  private volume=1
  private master?:GainNode
  private fx?:GainNode
  private music?:GainNode
  private ambience?:{ gain:GainNode; filter:BiquadFilterNode }
  private noiseBuffer?:AudioBuffer
  private timer?:number
  private nextBeat=0
  private step=0

  setVolume(percent:number){
    if(!Number.isFinite(percent))return
    this.volume=Math.max(0,Math.min(1,percent/100))
    if(this.master&&this.context)this.master.gain.setTargetAtTime(this.volume,this.context.currentTime,.026)
    if(this.sample)this.sample.volume=.64*this.volume
  }

  setMode(mode:MusicMode,intensity=.45){
    const energy=Math.max(0,Math.min(1,intensity))
    if(this.mode===mode&&Math.abs(energy-this.intensity)<.06)return
    const changed=this.mode!==mode
    this.mode=mode
    this.intensity=energy
    if(changed)this.step=0
    this.mix()
  }

  toggle(){
    this.enabled=!this.enabled
    if(this.enabled)this.play('select')
    else this.sync()
  }

  play(name:Cue){
    if(!this.enabled||document.hidden)return
    this.start()
    const url=cueFile(name)
    if(!url){this.synth(name);return}
    const id=++this.sampleSequence
    this.sample?.pause()
    this.sample=new Audio(url)
    this.sample.volume=.64*this.volume
    this.sample.play().catch(()=>{
      if(id===this.sampleSequence&&this.enabled&&!document.hidden)this.synth(name)
    })
  }

  private start(){
    if(!window.AudioContext)return
    if(!this.context){
      const ctx=this.context=new AudioContext()
      const bus=ctx.createDynamicsCompressor()
      bus.threshold.value=-14
      bus.ratio.value=4
      this.master=ctx.createGain()
      this.master.gain.value=this.volume
      bus.connect(this.master).connect(ctx.destination)
      this.fx=ctx.createGain()
      this.fx.connect(bus)
      this.music=ctx.createGain()
      this.music.gain.value=0
      this.music.connect(bus)
      const noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
      const samples=noise.getChannelData(0)
      let n=237667
      let brown=0
      for(let i=0;i<samples.length;i++){
        n=(Math.imul(n,1664525)+1013904223)>>>0
        const white=n/2147483648-1
        brown=.974*brown+.115*white
        samples[i]=.5*white+.5*brown
      }
      this.noiseBuffer=noise
      const wind=ctx.createBufferSource()
      wind.buffer=noise
      wind.loop=true
      const filter=ctx.createBiquadFilter()
      filter.type='lowpass'
      filter.frequency.value=540
      const gain=ctx.createGain()
      gain.gain.value=0
      wind.connect(filter).connect(gain).connect(this.music)
      const swell=ctx.createOscillator()
      const depth=ctx.createGain()
      swell.frequency.value=.14
      depth.gain.value=31
      swell.connect(depth).connect(filter.frequency)
      this.ambience={gain,filter}
      wind.start()
      swell.start()
      document.addEventListener('visibilitychange',()=>this.sync())
    }
    if(this.timer===undefined||this.context.state!=='running')this.sync()
  }

  private sync(){
    const ctx=this.context
    if(!this.enabled||document.hidden){
      window.clearTimeout(this.timer)
      this.timer=undefined
      this.sampleSequence++
      this.sample?.pause()
      if(ctx&&ctx.state!=='closed')void ctx.suspend().catch(()=>{})
      return
    }
    if(!ctx)return
    if(ctx.state!=='closed'&&(this.timer===undefined||ctx.state!=='running'))void ctx.resume().catch(()=>{})
    if(this.timer===undefined){
      this.nextBeat=ctx.currentTime+.035
      this.schedule()
    }
    this.mix()
  }

  private mix(){
    const ctx=this.context
    if(!ctx||!this.music||!this.ambience)return
    const t=ctx.currentTime
    const score=scores[this.mode]
    this.music.gain.setTargetAtTime(.68+this.intensity*.16,t,.32)
    this.ambience.gain.gain.setTargetAtTime(score.floor,t,.65)
    this.ambience.filter.frequency.setTargetAtTime(score.cutoff,t,.75)
  }

  private note(destination:AudioNode|undefined,type:OscillatorType,hz:number,time:number,
    length:number,gain:number,drop=1,attack=.015){
    const ctx=this.context
    if(!ctx||!destination)return
    const osc=ctx.createOscillator(), env=ctx.createGain()
    osc.type=type
    osc.frequency.setValueAtTime(hz,time)
    if(drop!==1)osc.frequency.exponentialRampToValueAtTime(hz*drop,time+length*.78)
    env.gain.setValueAtTime(.0001,time)
    env.gain.exponentialRampToValueAtTime(gain,time+attack)
    env.gain.exponentialRampToValueAtTime(.0001,time+length)
    osc.connect(env).connect(destination)
    osc.start(time)
    osc.stop(time+length+.01)
  }

  private texture(destination:AudioNode|undefined,time:number,hz:number,gain:number,length:number){
    const ctx=this.context
    if(!ctx||!this.noiseBuffer||!destination)return
    const noise=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), env=ctx.createGain()
    noise.buffer=this.noiseBuffer
    filter.type='bandpass'
    filter.frequency.setValueAtTime(hz,time)
    filter.frequency.exponentialRampToValueAtTime(hz*.42,time+length)
    filter.Q.value=.86
    env.gain.setValueAtTime(.0001,time)
    env.gain.exponentialRampToValueAtTime(gain,time+.014)
    env.gain.exponentialRampToValueAtTime(.0001,time+length)
    noise.connect(filter).connect(env).connect(destination)
    noise.start(time,.31)
    noise.stop(time+length+.02)
  }

  private schedule(){
    const ctx=this.context
    if(!ctx||!this.enabled||document.hidden){
      this.timer=undefined
      return
    }
    if(ctx.state==='running'){
      if(this.nextBeat<ctx.currentTime-.08)this.nextBeat=ctx.currentTime+.035
      while(this.nextBeat<ctx.currentTime+.16){
        const score=scores[this.mode]
        this.beat(this.nextBeat,score)
        this.nextBeat+=score.pulse
        this.step++
      }
    }
    this.timer=window.setTimeout(()=>this.schedule(),80)
  }

  private beat(time:number,score:typeof scores[MusicMode]){
    const step=this.step%8
    const chord=score.chords[Math.floor(this.step/8)%score.chords.length]
    const danger=this.mode==='combat'||this.mode==='boss'
    const bass=freq(chord[0]-12)
    if(step===0){
      for(const pitch of chord.slice(0,3))
        this.note(this.music,'sine',freq(pitch),time,score.pulse*9,.021,1,.48)
    }
    if(step===0||step===4)
      this.note(this.music,'triangle',bass,time,score.pulse*(danger?1.8:4.6),danger?.079:.039,1,.055)
    if(danger&&(step===2||step===6||(step===7&&this.intensity>.66))){
      this.texture(this.music,time,step===6?1150:520,.044+this.intensity*.03,.13)
      this.note(this.music,'sine',95,time,.17,.082+this.intensity*.028,.42,.008)
    }
    // The same four notes open the game and return, more slowly, after judgment.
    if(this.mode==='title'||this.mode==='ending'||this.mode==='birth'){
      const pulse=[2,-1,3,4,-1,-1,3,-1][step]
      if(pulse!==-1){
        const note=freq(chord[pulse]+(this.mode==='birth'?0:12))
        this.note(this.music,'sine',note,time,3,.055,1,.05)
        this.note(this.music,'sine',note*2.003,time,1.25,.011)
        this.note(this.music,'sine',note,time+score.pulse*1.5,1.7,.012)
      }
      if(step===0&&this.mode==='ending')
        this.note(this.music,'triangle',freq(chord[3]),time,4.4,.035,1,.9)
      return
    }
    if(this.mode==='camp'){
      if(step%2)this.texture(this.music,time,2350,.035+step*.003,.08)
      if(step===3||step===5)return
    }
    if(this.mode==='merchant'){
      if(step===2||step===6)this.texture(this.music,time,3480,.038,.24)
      if(step%3)return
    }
    if(this.mode==='boss'&&this.intensity>.6&&step%2===1){
      this.note(this.music,'triangle',bass*4,time,.34,.037,.87)
      if(this.intensity>.9)this.texture(this.music,time,2500,.052,.15)
    }
    const melody=danger?[2,1,3,1,2,4,3,1]:[2,3,4,2,1,3,4,3]
    if(this.mode!=='idle'||step%2===0){
      const pitch=chord[melody[step]]+(step===5&&!danger?12:0)
      this.note(this.music,'triangle',freq(pitch),time,score.pulse*(danger?2.6:4.4),
        (step%2===0?.033:.020)*(danger?1.18:1),1,.024)
      if(!danger)this.note(this.music,'sine',freq(pitch)*1.5,time+score.pulse*.13,score.pulse*2.8,.012)
    }
  }

  private synth(name:Cue){
    const ctx=this.context
    if(!ctx||!this.enabled)return
    const transient=percussion[name]
    const time=ctx.currentTime+.006
    if(transient)this.texture(this.fx,time,transient.hz,transient.gain,transient.length)
    const compact=name==='dash'||name==='attack'||name==='impact'||name==='critical'
    tones[name].forEach((hz,i)=>this.note(this.fx,transient?'triangle':'sine',hz,time+i*(compact?.036:.103),
      compact?.26:name==='select'?.26:.92,transient?.091:.069,compact?.48:1))
  }
}
