export type Point = { x: number; y: number }
export type Foe = 'stalker' | 'archer' | 'warden' | 'shade' | 'sovereign'
export type Room = {
  name: string
  task: string
  clear: string
  y: number
  enemies: Foe[]
  labels?: string[]
  rocks?: Obstacle[]
  nodes: Point[]
  objective: 'clear'|'relay'|'captain'
}
type Expedition = { name: string; art: 'field' | 'battle' | 'signal'; rooms: Room[] }

const station = (name: string, task: string, clear: string, y: number, enemies: Foe[], nodes: Point[] = [{ x: 755, y: 0 }], objective:Room['objective']='clear'): Room =>
  ({ name, task, clear, y, enemies, nodes, objective })

export const expeditions: Expedition[] = [
  { name: '새벽의 뜰', art: 'field', rooms: [
    station('첫 불씨', '수호령을 물리치고 제단에 불을 옮기세요.', '텅 빈 뜰에 첫 불이 켜졌다.', 550, ['stalker']),
    station('바람 목책', '순찰을 피해 두 풍향석을 먼저 깨울 수도 있습니다.', '바람이 울타리 안쪽으로 돌아왔다.', 485, ['archer','stalker'], [{x:560,y:-112},{x:788,y:85}],'relay'),
    station('뿌리의 문', '큰 수호령의 내려찍기를 피하고 문에 불을 옮기세요.', '뿌리 사이에서 새 길이 열렸다.', 600, ['warden','stalker']),
  ] },
  { name: '별빛 광맥', art: 'field', rooms: [
    station('무너진 채굴로', '협곡의 그림자들을 몰아내고 광맥에 도달하세요.', '돌을 들어 올리자 별빛이 비쳤다.', 645, ['shade','shade']),
    station('메아리 굴', '엇갈리는 조준선을 돌기둥 뒤에서 피하세요.', '끊어졌던 두 메아리가 다시 맞닿았다.', 430, ['archer','archer','stalker'], [{x:580,y:104},{x:804,y:-100}]),
    station('푸른 심장', '광맥을 지키는 수호령들을 넘어 심장석을 밝히세요.', '별의 심장이 낮게 뛰었다.', 560, ['warden','shade','archer']),
  ] },
  { name: '경계의 폐허', art: 'battle', rooms: [
    station('부서진 아치', '폐허의 안쪽까지 진입해 봉인석을 조사하세요.', '사슬을 단 낯선 발자국이 발견되었다.', 470, ['archer','stalker','shade']),
    station('두 맹세', '사슬의 두 매듭을 풀어 상인의 길을 찾으세요.', '봉인 뒤에서 상인의 목소리가 들렸다.', 625, ['warden','archer'], [{x:566,y:-105},{x:817,y:105}],'relay'),
    station('경계의 등불', '경계의 길목을 확보하고 등불을 올리세요.', '상인이 모닥불 앞에서 기다리고 있다.', 520, ['warden','stalker','shade']),
  ] },
  { name: '잿빛 회랑', art: 'battle', rooms: [
    station('낮은 성채', '성채의 순찰을 지나 접힌 깃발을 펼치세요.', '깃발에 남은 동료의 흔적이 드러났다.', 575, ['shade','stalker','archer']),
    station('재의 경사로', '장거리 조준을 끊으며 양쪽 불씨를 모으세요.', '재 속의 불씨 두 개를 건져냈다.', 435, ['archer','archer','shade'], [{x:560,y:-96},{x:795,y:104}]),
    station('타버린 다리', '큰 수호령 둘이 쓰러지면 다리를 열 수 있습니다.', '다리 건너에서도 별의 온기가 느껴진다.', 630, ['warden','warden','stalker'],undefined,'captain'),
  ] },
  { name: '먼 별의 해안', art: 'signal', rooms: [
    station('물결의 계단', '해안을 따라 번지는 그림자를 막고 첫 표지에 도달하세요.', '먼 궤도의 신호가 다시 들려왔다.', 600, ['shade','shade','archer']),
    station('쌍둥이 표지', '두 표지의 방향을 별이 떠오르는 곳으로 돌리세요.', '두 표지가 서로의 신호를 받았다.', 485, ['warden','stalker','archer'], [{x:560,y:-113},{x:805,y:88}],'relay'),
    station('신호의 언덕', '언덕을 지키는 적을 뚫고 신호를 올리세요.', '드디어 다른 세계에서도 답이 왔다.', 410, ['warden','warden','archer','shade']),
  ] },
  { name: '질서의 문', art: 'battle', rooms: [
    station('검은 계단', '왕좌로 이어지는 첫 길목의 수호령을 넘으세요.', '어둠이 걷히며 왕좌가 모습을 드러냈다.', 620, ['warden','archer','stalker','shade']),
    station('세 별의 봉인', '세 봉인을 열어 동료들의 힘을 왕좌 앞에 모으세요.', '세 별이 처음으로 같은 속도로 뛰었다.', 445, ['warden','archer','archer'], [{x:480,y:-95},{x:666,y:103},{x:842,y:-54}]),
    station('왕좌 앞뜰', '지배자의 마지막 근위대를 쓰러뜨리고 결전의 문을 여세요.', '이제, 남은 것은 지배자뿐이다.', 570, ['warden','warden','shade','stalker']),
  ] },
]

export const throne: Expedition = { name:'무너지는 왕좌', art:'battle', rooms:[
  station('질서의 지배자','무기가 빛나는 순간을 보고 움직이세요.','지배자의 사슬이 끊어졌다.',545,['sovereign'],[]),
] }
export const span = 960
export const ceiling = 260
export const floor = 754
export const camp: Point = { x: 112, y: 546 }

export type Obstacle = Point & { r: number }
export function obstacles(index: number, room: Room): Obstacle[] {
  if(room.rocks)return room.rocks
  if (room.enemies.includes('sovereign')) return []
  if(room.objective==='relay')return [
    {x:index*span+326,y:room.y+78,r:48},
    {x:index*span+477,y:room.y-111,r:53},
    {x:index*span+669,y:room.y+11,r:46},
  ]
  return [
    {x:index*span+300,y:room.y-113,r:47},
    {x:index*span+459,y:room.y+27,r:57},
    {x:index*span+690,y:room.y+119,r:38},
  ]
}

// Landmarks are authored in world space. Every approach has at least one
// unobstructed landing position, including when the Creator travels alone.
function region(name:string, art:Expedition['art'], task:string, labels:string[], points:[number,number][], rocks:[number,number,number][], enemies:Foe[]=[]): Expedition {
  const room=station(name,task,'',518,enemies,points.map(([x,y])=>({x,y:y-518})),enemies.length?'clear':'relay')
  room.labels=labels
  room.rocks=rocks.map(([x,y,r])=>({x,y,r}))
  return { name,art,rooms:[room] }
}
export const adventureExpeditions:Expedition[]=[
  region('창조의 성소','field','세 빛과 함께 집을 찾아보세요',['첫 샘','이름나무','작은 불씨'],
    [[320,400],[603,605],[832,424]],[[230,621,52],[462,490,55],[703,342,40],[789,658,38]]),
  region('기억의 숲','field','숲이 들려준 선율을 되돌려 주세요',['풀잎','빗방울','별'],
    [[225,355],[498,627],[787,400]],[[326,516,57],[495,379,43],[668,577,46]]),
  region('상인의 피난처','field','등불의 주인을 만나세요',['꺼진 등불','여행 상인'],
    [[377,615],[758,433]],[[260,424,46],[545,535,62],[780,635,36]]),
  region('봉인된 유적','field','옛 창조주의 기록을 해독하세요',['기억의 비문','그림자 문','태양 문'],
    [[260,500],[621,646],[805,366]],[[409,623,38],[492,455,56],[727,522,42]]),
  region('침식의 심연','battle','정찰병을 물리치고 마지막 둥지를 지키세요',['무너진 둥지','벼랑길'],
    [[422,362],[815,595]],[[258,645,44],[548,548,45],[721,330,38]],['stalker','archer']),
  region('별의 심장','signal','불 곁에서 마지막 밤을 보내세요',['마지막 모닥불','심판의 문'],
    [[357,553],[802,402]],[[271,370,42],[551,490,49],[713,647,48]]),
]
