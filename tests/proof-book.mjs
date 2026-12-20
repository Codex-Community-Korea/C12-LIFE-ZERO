// Print an editable HTML report using the captured results and original frames.
import { chromium } from '@playwright/test'
import { readFile,writeFile,mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { appearanceNames as labels } from '../src/dna-appearance.ts'

const json=async file=>JSON.parse(await readFile('docs/proof/'+file+'.json','utf8'))
const d=await json('dna/verification'), s=await json('story/story'), c=await json('combat/combat')
assert.equal(d.entry,s.entry)
assert.equal(s.routes.length,8)
assert.equal(d.initial.seed,14)
assert.equal(s.portraitComparison.identicalPNG,true)
assert.equal(d.worlds.length,4)
assert.equal(c.paired.name,'루아')
const {counts:n}=d
const pic=(path,caption)=>`<figure><img src="${path}.jpg"><figcaption>${caption}</figcaption></figure>`
const sheet=(no,label,title,subtitle,body,note)=>`<section>
<header><b>LIFE ZERO　 /　 THE FIRST LIFE</b><span>TEAM C12　 ·　 DNA ENGINE　 /　 0${no}</span></header>
<main><div class="eyebrow">${label}</div><h1>${title}</h1><p>${subtitle}</p>${body}</main>
<footer>${note}</footer></section>`
const table=rows=>`<table>${rows.map((row,i)=>`<tr>${row.map(v=>i?`<td>${v}</td>`:`<th>${v}</th>`).join('')}</tr>`).join('')}</table>`
const paths=['paired','alone']
const html=`<!doctype html><html lang="ko"><meta charset="utf-8"><title>LIFE ZERO · DNA 검증 기록</title>
<style>
@page{size:1280px 990px;margin:0}
*{box-sizing:border-box;print-color-adjust:exact;-webkit-print-color-adjust:exact}
body,figure,h1,p{margin:0}body{font:22px/1.45 "Apple SD Gothic Neo",sans-serif;color:#162641;background:#c8d0db;word-break:keep-all}
section{background:#fbfaf6;width:1280px;height:990px;position:relative;break-after:page;margin:auto}
section:last-child{break-after:auto}header{padding:0 58px;background:#101d35;color:#efcf93;height:68px;display:flex;align-items:center;justify-content:space-between;font:17px Arial;letter-spacing:3px}
header span{color:#d6e4ed;font-size:15px}
main{margin:30px 58px 0}.eyebrow{font-weight:700;color:#187062;letter-spacing:2px;font-size:18px}
h1{font-size:44px;letter-spacing:-1px;margin:5px 0 4px;line-height:1.28}
p{color:#374962;font-size:22px}
.pair,.four,.three{display:grid;grid-template-columns:repeat(2,1fr);gap:22px;margin-top:23px}
.four{grid-template-columns:repeat(4,1fr);gap:14px}.three{grid-template-columns:repeat(3,1fr);gap:16px}
img{width:100%;display:block;aspect-ratio:16/9;object-fit:contain;background:#091126}
figcaption{margin-top:8px;color:#163d54;font-size:20px;font-weight:600}
table{margin:20px 0 0;border-collapse:collapse;width:100%;text-align:left;font-variant-numeric:tabular-nums}
th,td{padding:9px 15px;border-bottom:1px solid #c1cbd3;font-size:20px}
th{background:#e5eceb;color:#315861}td:first-child{font-weight:700}
footer{position:absolute;bottom:25px;left:58px;right:58px;border-top:1px solid #b2bdc4;padding-top:12px;font-size:18px;color:#43576a}
.explain{font-size:21px;color:#304a59;margin:20px 0 0;border-left:4px solid #b38b4e;padding:3px 0 3px 16px}
</style>
${sheet(1,'01　/　새 게임과 고정 시드','새 게임 네 판에서 태어난 열두 생명',
`기본 모드에서 무작위로 태어난 동료의 식별자 ${n.id}개와 초상 ${n.portrait}개를 구분했다. 종족 ${n.species}종, 성격 ${n.personality}종, 원소 ${n.element}종을 관찰했다.`,
`<div class="four">${d.worlds.map((w,i)=>pic('dna/world-'+(i+1)+'-0',`${i+1}판　${labels.species[w.cast[0].species]} · ${w.cast[0].skill}`)).join('')}</div>
${table([['판','월드 시드','세 동료의 종족 · 탄생 순서','첫째 성격','첫째 원소'],...d.worlds.map((w,i)=>[i+1,w.seed,w.cast.map(b=>labels.species[b.species]).join(' · '),w.cast[0].personality,labels.element[w.cast[0].element]])])}
<div class="explain">표본의 주 기술은 ${n.skills}종, 기술과 원소 조합은 ${n.skillsWithElement}종이었다. 네 판 모두 한 판 안에서는 세 동료의 주 기술이 같았다.<br>시드 14로 시작한 두 판은 세 동료 모두 초기 DNA, 직업, 성격, 능력치와 초상이 일치했다.</div>`,
'Chromium 기본 모드에서 새 게임으로 시작했다. 네 판 모두 이어하기 후 동료별 초상을 다시 대조했다. 수치는 이 표본에만 해당한다.')}
${sheet(2,'02　/　성장과 복원　　 SEED 14','루아의 네 성장 단계에 남은 하나의 DNA',
'0000000e-0　·　달여우　·　불 속성　·　신중한 성격　·　전사 적성　·　결속 치유',
`<div class="four">${d.paired.growth.map((g,i)=>pic('dna/growth-'+i,`${g.stage}　신뢰 ${g.trust} · 유대 ${g.bond}`)).join('')}</div>
<div class="pair">${pic('dna/paired-detail','상세 기록　·　활동당 경험치 114, 누적 342')+pic('dna/evolution','셋째 밤　·　루아와 아린의 성장')}</div>`,
'초기 공격력 5, 방어력 2, 생명력 10. 네 단계마다 저장하고 새로고침했다. 같은 단계에서는 DNA, 경험, 기억, 관계와 초상 픽셀이 복원됐고 단계 사이에서는 초상이 달라졌다. 이중 나선은 약 470ms 간격으로 두 프레임을 비교했다.')}
${sheet(3,'03　/　같은 DNA, 다른 경험　　 SEED 14','같은 적을 마주한 루아의 선택',
'두 판 모두 셋째 밤에 노을을 보냈다. 넷째 날 창조주를 움직이지 않았고, 다섯째 날에는 같은 위치를 한 번 우클릭했다.',
`<div class="pair">${pic('combat/paired-9','A　·　동료와 화음을 맞추고 아린과 세 번 활동한 루아')+pic('combat/alone-9','B　·　광석을 택하고 세 번 휴식한 루아')}</div>
${table([['관찰 항목','A　공동 활동','B　휴식'],
['셋째 날 아침 → 이별 직후',...paths.map(k=>d[k].day3.mood+' → '+d[k].day4.mood)],
['이별 직후',...paths.map(k=>`신뢰 ${d[k].day4.trust} · 유대 ${d[k].day4.bond} · ${d[k].day4.stage}`)],
['넷째 날 자율 행동',...paths.map(k=>`${d[k].trace[0].action.split(' ·')[0]}　에너지 25 → ${d[k].trace.at(-1).energy}`)],
['다섯째 날 전투',...paths.map(k=>`${c[k].trace[8].behavior.split(' ·')[0]}　첫 적의 남은 체력 ${c[k].remainingEnemyHP[0]}`)]])}`,
'두 판 모두 4일차에 같은 문 두 곳을 열고 쉬었다. 전투는 Playwright 시계를 사용했고 창조주는 공격하지 않았다. 남은 체력은 약 2.5초 뒤의 동료 전체 전투 결과다. 신뢰, 유대, 성장과 다른 동료의 경험이 함께 변했다.')}
${sheet(4,'04　/　거래와 재회　　 SEED 58','아린의 모습은 그대로, 관계에는 이별의 기억',
'0000003a-1　·　성장기 별정령　·　신뢰 60 → 30　·　유대 30 유지　·　안심 → 상처',
`<div class="pair">${pic('story/arin-day3','거래 전　·　아린이 성장기에 도달한 셋째 날')+pic('story/arin-day7','재회　·　계약 뒤에도 400 × 384 초상 픽셀 일치')}</div>
<div class="three">${pic('story/merchant-before','세 동료의 거래 선택')+pic('story/reunion','전원 판매 후 세 동료의 귀환')+pic('story/boss-3','무판매 경로의 보스 최종 형태')}</div>`,
'0~3명 판매 조합 8개, 판매 12건의 기록을 대조했다. 루아를 먼저 보내 신뢰가 10, 아린의 계약으로 20 줄었다. 이 페이지는 야영과 전투를 게임 엔진에서 진행하고 해당 저장 지점을 브라우저에서 열어 촬영했다. ')}
</html>`
await writeFile('docs/proof/index.html',html)
const browser=await chromium.launch()
try{
  const p=await browser.newPage()
  await p.goto(pathToFileURL(resolve('docs/proof/index.html')).href)
  await p.evaluate(()=>document.fonts.ready)
  assert(await p.evaluate(()=>[...document.images].every(i=>i.naturalWidth>0)))
  const gaps=await p.locator('section').evaluateAll(pages=>pages.map(s=>s.querySelector('footer').getBoundingClientRect().top-s.querySelector('main').getBoundingClientRect().bottom))
  console.log(gaps)
  assert(gaps.every(g=>g>=6))
  await mkdir('output/pdf',{recursive:true})
  await p.pdf({path:'output/pdf/LIFE-ZERO-DNA.pdf',printBackground:true,preferCSSPageSize:true})
}finally{await browser.close()}
