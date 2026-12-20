import { cueFile } from './assets.ts'
import { appearance } from './dna-appearance.ts'
import type { DNA } from './engine.ts'

const tones = {
  step:[], select:[659], birth:[294,440,587,880], work:[330,494,659], forge:[185,740],
  deal:[220,196,138], attack:[], defend:[220,440], heal:[494,659,988],
  danger:[110,117,55], defeat:[196,165,110,73], ending:[294,370,440,587], signal:[523,392,784],
  dash:[], critical:[85,165,1175], impact:[104,50], skill:[262,392,698],
  phase:[73,98,147,208], evolve:[196,294,392,587,784], interact:[440,660],
  parry:[], q:[], dna:[], e:[], r:[], chains:[], entrance:[], ascend:[],
}
export type Cue = keyof typeof tones
export type MusicMode = 'idle'|'title'|'birth'|'camp'|'merchant'|'ending'|'explore'|'combat'|'boss'

const percussion: Partial<Record<Cue,{ hz:number; gain:number; length:number }>> = {
  step:{hz:695,gain:.051,length:.16}, attack:{hz:2100,gain:.13,length:.12}, dash:{hz:3350,gain:.10,length:.19},
  impact:{hz:340,gain:.25,length:.21}, defend:{hz:1700,gain:.16,length:.16},
  critical:{hz:1530,gain:.22,length:.29}, forge:{hz:2700,gain:.12,length:.23},
  phase:{hz:240,gain:.22,length:.68},
}
type Score={ pulse:number; chords:number[][]; floor:number; cutoff:number }
const scores: Record<Exclude<MusicMode,'boss'>,Score> = {
  title:{pulse:.54,floor:.03,cutoff:550,chords:[[38,45,50,57,64],[34,41,53,57,62],[29,36,48,55,60],[36,43,52,55,62]]},
  birth:{pulse:.45,floor:.017,cutoff:880,chords:[[50,57,62,66,69],[47,54,59,62,66],[43,50,59,62,69],[45,52,57,62,64]]},
  camp:{pulse:.56,floor:.033,cutoff:420,chords:[[41,48,53,60,64],[45,52,57,60,64],[43,50,55,59,62],[36,43,52,55,60]]},
  merchant:{pulse:.37,floor:.027,cutoff:210,chords:[[38,45,50,53,57],[39,46,51,55,58],[33,40,49,52,55],[34,41,50,53,57]]},
  ending:{pulse:.61,floor:.022,cutoff:545,chords:[[38,45,50,57,64],[34,41,53,57,62],[43,50,55,58,62],[41,48,53,57,60]]},
  idle:{pulse:.46,floor:.024,cutoff:540,chords:[[45,52,59,60,64],[41,48,55,57,60],[48,55,62,64,67],[43,50,57,59,62]]},
  explore:{pulse:.39,floor:.041,cutoff:730,chords:[[45,52,57,60,64],[48,55,60,64,67],[41,48,57,60,64],[43,50,55,59,62]]},
  combat:{pulse:.28,floor:.052,cutoff:360,chords:[[38,45,53,57,60],[34,41,50,53,57],[36,43,48,51,55],[33,40,46,52,57]]},
}
// Rows are chord voicings in MIDI notes. Each phase starts its own first
// measure and plays on the same audio clock as the rest of the score.
const judgment:Score[]=[
  {pulse:.334,floor:.036,cutoff:510,chords:[[38,45,50,53,57],[34,41,50,53,58],[41,48,53,57,60],[33,40,49,52,57]]},
  {pulse:.253,floor:.052,cutoff:295,chords:scores.merchant.chords},
  {pulse:.158,floor:.051,cutoff:335,chords:[[33,40,48,52,57],[32,39,47,51,56],[29,36,45,48,53],[28,35,44,47,52]]},
  {pulse:.196,floor:.044,cutoff:440,chords:[[38,45,50,53,57],[34,41,46,50,53],[36,43,48,52,55],[33,40,49,52,57]]},
]
const movement=(energy:number)=>energy===0?0:energy<.5?1:energy<.84?2:3
const freq = (midi:number) => 440*2**((midi-69)/12)

// Clustered area hits land on the same frame. One transient carries each cluster.
const spacing:Partial<Record<Cue,number>>={attack:.075,impact:.06,critical:.08,defend:.095,heal:.1,interact:.09}
const resonance = {
  ember:[196,392,587], tide:[494,392,294], stone:[110,147,220],
  gale:[587,880,988], bloom:[330,494,659], astral:[440,659,1175],
}

export class Sound {
  enabled=true
  private mode:MusicMode='idle'
  private intensity=0
  private context?:AudioContext
  private sample?:HTMLAudioElement
  private sampleSequence=0
  private volume=1
  private movieActive=false
  private musicVolume=1
  private musicLevel?:GainNode
  private lastSound:Partial<Record<Cue,number>>={}
  private stride=0
  private swing=0
  private master?:GainNode
  private fx?:GainNode
  private music?:GainNode
  private ambience?:{ gain:GainNode; filter:BiquadFilterNode }
  private noiseBuffer?:AudioBuffer
  private timer?:number
  private nextBeat=0
  private step=0

  get narrationVolume(){return this.enabled?this.volume:0}

  setMovieActive(active:boolean){
    this.movieActive=active
    this.sync()
  }

  setVolume(percent:number){
    if(!Number.isFinite(percent))return
    this.volume=Math.max(0,Math.min(1,percent/100))
    if(this.master&&this.context)this.master.gain.setTargetAtTime(this.volume,this.context.currentTime,.026)
    if(this.sample)this.sample.volume=.64*this.volume
  }

  setMusicVolume(percent:number){
    if(!Number.isFinite(percent))return
    this.musicVolume=Math.max(0,Math.min(1,percent/100))
    if(this.musicLevel&&this.context)this.musicLevel.gain.setTargetAtTime(this.musicVolume,this.context.currentTime,.026)
  }

  setMode(mode:MusicMode,intensity=.45){
    const energy=Math.max(0,Math.min(1,intensity))
    const changed=this.mode!==mode||mode==='boss'&&movement(energy)!==movement(this.intensity)
    if(!changed&&Math.abs(energy-this.intensity)<.06)return
    this.mode=mode
    this.intensity=energy
    if(changed)this.step=0
    this.mix()
  }

  private get score(){
    return this.mode==='boss'?judgment[movement(this.intensity)]:scores[this.mode]
  }

  toggle(){
    this.enabled=!this.enabled
    if(this.enabled)this.play('select')
    else this.sync()
  }

  play(name:Cue,dna?:DNA){
    if(this.movieActive||!this.enabled||document.hidden)return
    this.start()
    if(this.context&&spacing[name]){
      const time=this.context.currentTime
      if(time-(this.lastSound[name]??-1)<spacing[name])return
      this.lastSound[name]=time
    }
    const url=cueFile(name)
    if(!url){this.synth(name,dna);return}
    const id=++this.sampleSequence
    this.sample?.pause()
    this.sample=new Audio(url)
    this.sample.volume=.64*this.volume
    this.sample.play().catch(()=>{
      if(id===this.sampleSequence&&this.enabled&&!document.hidden)this.synth(name,dna)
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
      this.musicLevel=ctx.createGain()
      this.musicLevel.gain.value=this.musicVolume
      this.music.connect(this.musicLevel).connect(bus)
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
    if(this.movieActive||!this.enabled||document.hidden){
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
    const score=this.score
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
    noise.start(time,time%1.7)
    noise.stop(time+length+.02)
  }

  private schedule(){
    const ctx=this.context
    if(this.movieActive||!ctx||!this.enabled||document.hidden){
      this.timer=undefined
      return
    }
    if(ctx.state==='running'){
      if(this.nextBeat<ctx.currentTime-.08)this.nextBeat=ctx.currentTime+.035
      while(this.nextBeat<ctx.currentTime+.16){
        const score=this.score
        this.beat(this.nextBeat,score)
        this.nextBeat+=score.pulse
        this.step++
      }
    }
    this.timer=window.setTimeout(()=>this.schedule(),80)
  }

  private battleBeat(t:number,score:Score){
    const phase=movement(this.intensity)
    const bar=phase===0?6:phase===2?12:8
    const step=this.step%bar
    const measure=Math.floor(this.step/bar)
    const c=score.chords[measure%score.chords.length]
    const root=freq(c[0]), p=score.pulse
    const drum=(hz:number,weight:number)=>{
      this.note(this.music,'sine',hz,t,.27,weight,.39,.007)
      this.texture(this.music,t,hz*4,.036,.11)
    }
    if(step===0){
      this.note(this.music,'triangle',root,t,p*bar,.059,1,.045)
      for(const n of c.slice(1,4))this.note(this.music,'sine',freq(n),t,p*(bar+1),.021,1,.34)
    }
    switch(phase){
      // The three lights of the opening, separated by empty beats in 6/8.
      case 0:{
        if(step===0||step===3)drum(107,.058)
        if(step===1||step===4||step===5&&measure%2){
          const hz=freq(c[step===1?4:step===4?3:2]+12)
          this.note(this.music,'sine',hz,t,1.85,.044,1,.042)
          this.note(this.music,'sine',hz*2.01,t,.64,.01)
          this.note(this.music,'sine',hz/2,t+p*.74,1.1,.017,1,.06)
        }
        break
      }
      // The merchant's bell over a 3+3+2 walking bass.
      case 1:{
        if(step===0||step===3||step===6){
          const hz=freq(c[step===0?3:step===3?4:2]+12)
          this.note(this.music,'sine',hz,t,1.38,.043)
          this.note(this.music,'sine',hz*2.71,t,.41,.013,.986)
          drum(step===0?119:143,step===0?.109:.074)
        }else if(step%2)this.note(this.music,'triangle',freq(c[1]),t,.34,.055,1,.01)
        break
      }
      // Collector: three short plucked notes per beat, answering in octaves.
      case 2:{
        const index=[0,1,2,1,3,1,0,2,4,1,3,2][step]
        const hz=freq(c[index]+(step>=6&&measure%2?12:0))
        this.note(this.music,'triangle',hz,t,.44,step%3?.032:.062,.99,.007)
        if(step%6===0)drum(106,.113)
        if(step%6===3)this.texture(this.music,t,1210,.087,.23)
        if(step===5||step===11)this.note(this.music,'sine',hz*2,t,.67,.036,1,.025)
        break
      }
      // False Creator: the opening melody in reverse over doubled brass.
      case 3:{
        if(step%2===0)drum(step%4===0?104:159,step%4===0?.113:.076)
        else this.texture(this.music,t,2440,.052,.13)
        if(step===0||step===2||step===5||step===7){
          const hz=freq(c[step===0?3:step===2?4:step===5?3:2])
          this.note(this.music,'triangle',hz,t,.93,.054,1,.059)
          this.note(this.music,'sine',hz*2.007,t,.79,.033,1,.089)
          this.note(this.music,'triangle',hz*.499,t,.65,.026,1,.041)
        }
        break
      }
    }
  }

  private beat(time:number,score:Score){
    if(this.mode==='boss')return this.battleBeat(time,score)
    const step=this.step%8
    const chord=score.chords[Math.floor(this.step/8)%score.chords.length]
    const danger=this.mode==='combat'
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
    if(this.mode==='explore'){
      // Leave room between phrases for footsteps and the call of a distant bird.
      if(this.step%40===19){
        this.note(this.music,'sine',1150,time,.19,.013,1.32,.04)
        this.note(this.music,'sine',1420,time+.21,.22,.010,.81,.032)
      }
      if((this.step%32>=28)||(this.step%16===7))return
    }
    const melody=danger?[2,1,3,1,2,4,3,1]:[2,3,4,2,1,3,4,3]
    if(this.mode!=='idle'||step%2===0){
      const pitch=chord[melody[step]]+(step===5&&!danger?12:0)
      this.note(this.music,'triangle',freq(pitch),time,score.pulse*(danger?2.6:4.4),
        (step%2===0?.033:.020)*(danger?1.18:1),1,.024)
      if(!danger)this.note(this.music,'sine',freq(pitch)*1.5,time+score.pulse*.13,score.pulse*2.8,.012)
    }
  }

  private synth(name:Cue,dna?:DNA){
    const ctx=this.context
    if(!ctx||!this.enabled)return
    const transient=percussion[name]
    const time=ctx.currentTime+.006
    if(transient)this.texture(this.fx,time,transient.hz,transient.gain,transient.length)
    const strike=(hz:number,delay:number,length:number,gain:number,drop=1,type:OscillatorType='sine')=>
      this.note(this.fx,type,hz,time+delay,length,gain,drop,.006)
    switch(name){
      case 'step':
        strike(this.stride++%2?122:105,0,.115,.036,.46)
        return
      case 'attack':{
        const up=this.swing++%2
        strike(up?285:348,0,.135,.055,up?1.47:.38,'triangle')
        strike(132,.02,.19,.079,.47)
        this.texture(this.fx,time+.035,up?3540:2470,.106,.145)
        return
      }
      case 'dash':
        this.texture(this.fx,time+.041,1080,.129,.24)
        strike(315,0,.16,.051,1.91)
        strike(475,.045,.27,.037,.52)
        return
      case 'parry':
        this.texture(this.fx,time,3950,.21,.075)
        strike(193,0,.17,.125,.55)
        strike(1175,0,.48,.062)
        strike(1760,.021,.42,.025)
        strike(1568,.056,.73,.042)
        strike(784,.115,.55,.033)
        return
      case 'entrance':
        this.texture(this.fx,time,430,.20,1.12)
        strike(138,0,1.46,.145,.32)
        strike(294,.072,1.24,.065,.94,'triangle')
        strike(798,.08,.9,.027,.96)
        strike(110,.41,1.22,.072,.65)
        return
      case 'ascend':
        strike(147,0,1.26,.111)
        for(const [i,hz] of [294,440,587,740,880].entries()){
          strike(hz,i*.085,1.18,.059)
          strike(hz*2.003,i*.085,.52,.014)
        }
        return
      case 'defend':
        strike(145,0,.2,.081,.71,'triangle')
        strike(392,.008,.23,.039,.95)
        return
      case 'critical':
        strike(159,0,.33,.18,.24)
        strike(780,0,.11,.055,.33,'triangle')
        strike(91,.068,.31,.088,.61,'triangle')
        return
      case 'q':
        this.texture(this.fx,time,3200,.16,.24)
        strike(290,0,.22,.078,2.25,'triangle')
        strike(143,.08,.24,.106,.31)
        return
      case 'e':
        strike(147,0,.57,.083,1.01,'triangle')
        strike(293,.02,.75,.061)
        strike(296,.02,.75,.054)
        this.texture(this.fx,time,630,.19,.54)
        return
      case 'r':
        this.texture(this.fx,time,2700,.27,.72)
        strike(182,0,.88,.157,.25)
        ;[294,440,587,880].forEach((hz,i)=>strike(hz,.05*i,.97,.059,1,'triangle'))
        strike(99,.182,.62,.13,.35)
        return
      case 'dna':{
        const element=dna?appearance(dna).element:undefined
        const notes=element?resonance[element]:[220,330,440]
        this.texture(this.fx,time,notes[0]*3,.10,.49)
        notes.forEach((hz,i)=>strike(hz,i*.058,.74,.068,1,element==='stone'||element==='ember'?'triangle':'sine'))
        return
      }
      case 'deal':
      case 'chains':
        for(let i=0;i<(name==='chains'?3:1);i++){
          this.texture(this.fx,time+i*.24,3250,.21,.12)
          strike(1020-i*137,i*.24,.25,.05,.92,'triangle')
          strike(1513-i*83,i*.24+.052,.28,.024)
        }
        strike(128,.09,.84,.112,.42)
        break
      case 'birth':
      case 'evolve':
        strike(147,0,1.2,.065,2)
        strike(1175,.4,1.07,.022)
        strike(1175,.64,.91,.011)
        break
      case 'phase':
        strike(124,0,1.2,.143,.28)
        this.texture(this.fx,time+.29,1950,.11,.84)
        break
    }
    const compact=name==='impact'
    tones[name].forEach((hz,i)=>this.note(this.fx,transient?'triangle':'sine',hz,time+i*(compact?.036:.103),
      compact?.26:name==='select'?.26:.92,transient?.091:.069,compact?.48:1))
  }
}
