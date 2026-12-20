# LIFE ZERO · DNA 엔진 검증

[검증서 PDF](../output/pdf/LIFE-ZERO-DNA.pdf) · [편집 가능한 HTML](proof/index.html) · [시드와 초상 대조](proof/dna/verification.json) · [전투 관측값](proof/combat/combat.json) · [거래와 재회 기록](proof/story/story.json)

2026년 12월 20일, Chromium 161의 기본 모드에서 프로덕션 번들 `index-CmgxdCHe.js`를 사용했다. 본문은 실제로 관찰한 표본을 다룬다. 번호는 첫째부터, JSON의 슬롯과 파일명 끝 번호는 0부터 센다.

## A · 무작위 새 게임

새 게임 4판을 순서대로 기록했다. 총 12명에서 식별자 12개, 초상 12개, 종족 6종, 성격 4종, 원소 6종, 주 기술 3종, 주 기술과 원소의 조합 10종이 관찰됐다. 네 판 모두 다시 불러온 초상과 개체 정보가 일치했다.

| 월드 시드 | 첫째 | 둘째 | 셋째 | 공통 주 기술 |
|---|---|---|---|---|
| 148116766 | [하늘가오리](proof/dna/world-1-0.jpg) | [별정령](proof/dna/world-1-1.jpg) | [달여우](proof/dna/world-1-2.jpg) | 결속 치유 |
| 943640375 | [별올빼미](proof/dna/world-2-0.jpg) | [하늘가오리](proof/dna/world-2-1.jpg) | [별정령](proof/dna/world-2-2.jpg) | 불꽃 폭발 |
| 2402442694 | [하늘가오리](proof/dna/world-3-0.jpg) | [별정령](proof/dna/world-3-1.jpg) | [신록사슴](proof/dna/world-3-2.jpg) | 수호 맹세 |
| 967679874 | [별정령](proof/dna/world-4-0.jpg) | [비룡](proof/dna/world-4-1.jpg) | [별올빼미](proof/dna/world-4-2.jpg) | 수호 맹세 |

**편중이 있다.** 네 판 모두 각 판 안에서는 세 동료의 주 기술이 같았다. 별도 표본으로 `randomStream(1)`에서 `Math.floor(rng()*2**32)`를 128회 뽑아 기본 모드 `World`의 `genes.trait`을 집계했다. 110판에서 한 종류, 18판에서 두 종류였다. 참조 엔진의 첫 난수가 슬롯 간 강하게 연관된다. 기존 판의 유전자를 유지하기 위해 생성식은 보존했다. 종족별 행동과 원소 효과, 기술명은 구분해 표시한다.

## B · 같은 시드

시드 14로 새 게임을 두 번 시작했다. 기본 이름과 직업을 동일하게 선택했고 세 동료의 초기 DNA, 성격, 외형, 직업, 능력치와 초상 해시가 각각 일치했다. 첫째 루아는 `0000000e-0`, 불 속성 달여우, 신중한 성격, 충직함, 전사 적성, 뿌리 성장, 활동당 경험치 114다. 게임 내 초기 공격력 5, 방어력 2, 생명력 10이다. 원본 유전자 필드와 게임에서 파생한 능력치는 JSON에서 분리했다.

## C · 같은 루아에게 남은 다른 기억

처음 사흘은 저장 주입이나 시계 조작 없이 브라우저에서 실제 입력으로 진행했다. 두 판 모두 셋째 밤에 노을을 보냈다. 루아의 DNA는 양쪽에서 초기값과 일치했다.

| 관찰 | A · 아린과 세 번 활동 | B · 루아는 세 번 휴식 |
|---|---|---|
| 숲에서 택한 길 | 동료와 화음 맞추기 | 광석 채취 |
| 셋째 날 아침 | 확신, 신뢰 80 | 호기심, 신뢰 40 |
| 이별 직후 | [상실, 신뢰 80, 유대 45](proof/dna/paired-detail.jpg) | [상실, 신뢰 30, 유대 0](proof/dna/alone-detail.jpg) |
| 성장과 능력 | 성년기, 공격력 19 | 빛, 공격력 5 |
| 넷째 날, 창조주 정지 | [자율 탐색](proof/dna/paired-field.jpg), [에너지 25 → 55](proof/dna/paired-result.jpg) | [경계](proof/dna/alone-field.jpg), [에너지 25 유지](proof/dna/alone-result.jpg) |
| 다섯째 날, 같은 우클릭 | [엄호](proof/combat/paired-9.jpg), 첫 적 체력 40 | [협공](proof/combat/alone-9.jpg), 첫 적 체력 48 |

4일차 두 저장본을 그대로 이어서 그림자 문과 태양 문을 직접 열고 쉬었다. 5일차에는 Playwright 시계로 진행하며 (320, 465)를 한 번 우클릭했다. 창조주는 공격하지 않았다. 약 2.5초 뒤 첫 적 체력을 저장본에서 읽었다. 두 경로의 성장, 유대, 신뢰, 기억과 다른 동료의 경험이 함께 다르므로 개별 요인의 기여도는 분리할 수 없다.

## D · 거래와 재회

시드 58에서 0명 1가지, 1명 3가지, 2명 3가지, 3명 1가지의 총 8조합을 검사했다. 12건의 거래 직전과 직후에 이름, 유전자, 직업, 외형, 성장과 능력치가 일치했다. 기존 기억에 이별이 추가되고 신뢰가 변했다. 거래 직후의 개체 기록이 결전까지 유지됐다.

[거래 전](proof/story/merchant-before.jpg) · [첫 계약 후](proof/story/merchant-after.jpg) · [전원 재등장](proof/story/reunion.jpg) · [아린의 셋째 날](proof/story/arin-day3.jpg) · [아린의 일곱째 날](proof/story/arin-day7.jpg)

아린 `0000003a-1`의 성장기 초상은 400×384 캔버스의 PNG가 일치했다. 전원 판매에서 루아의 이별과 자신의 계약으로 신뢰 60 → 50 → 30, 유대 30이 됐다. 결전의 사슬 공격은 직업과 원소를 반영한다. 이 경로의 세 기술은 대지의 빼앗긴 칼날, 바람의 묶인 별씨, 불의 사슬 결정이다.

촬영용 경로는 탄생 후 야영을 `World`로 진행하고 거래는 브라우저로 조작했다. 전투는 복제한 결전 저장본에서 `ActionRun`을 60Hz로 자동 조작하고 각 단계와 최종 선택을 이어하기로 열었다. 별도로 `tests/journey.spec.ts`에서 시드 12의 8조합 모두 새 게임부터 엔딩까지 브라우저로 완주했다.

## E · 성장과 이어하기

[빛](proof/dna/growth-0.jpg) → [유년기](proof/dna/growth-1.jpg) → [성장기](proof/dna/growth-2.jpg) → [성년기](proof/dna/growth-3.jpg) · [성장 연출](proof/dna/evolution.jpg)

각 단계에서 새로고침 후 이어하기를 선택하고 세 동료의 전체 기록과 루아의 초상 캔버스를 비교했다. 같은 단계의 복원 전후가 일치했고 네 단계의 초상 해시는 달랐다. 상세 화면 이중 나선은 약 470ms 간격 두 프레임의 해시가 달랐다. JPG는 비교용 화면 캡처이며 픽셀 검사는 압축 전 캔버스에서 수행했다.

## 발표용 화면

[타이틀](proof/story/title.jpg) · [창조주 선택](proof/story/creator.jpg) · [오프닝](proof/story/opening.jpg) · [강화 전](proof/combat/workshop-before.jpg) · [강화 후](proof/combat/workshop-after.jpg)

[타락한 상인](proof/story/boss-1.jpg) · [생명의 수집가](proof/story/boss-2.jpg) · [거짓 창조주](proof/story/boss-3.jpg) · [가족의 귀환](proof/story/family-reunion.jpg) · [THE GOD](proof/story/ending-control.jpg) · [THE FREEDOM](proof/story/ending-freedom.jpg) · [THE FIRST FAMILY](proof/story/ending-rescue.jpg)

## 재현

`npm run build` 후 별도 터미널에서 `npm run preview -- --host 127.0.0.1 --port 4182 --strictPort`를 실행한다. 아래 검사는 새 표본으로 같은 경로의 증거 파일을 갱신하므로 별도 작업 사본에서 실행하는 편이 좋다. 전체 여정은 브라우저 시계를 사용한다.

```sh
LIFE_ZERO_PREVIEW=1 LIFE_ZERO_PORT=4182 npm run test:e2e -- journey.spec.ts
DNA_OUT=docs/proof/dna LIFE_ZERO_PORT=4182 node tests/dna-proof.mjs
COMBAT_OUT=docs/proof/combat LIFE_ZERO_PORT=4182 node tests/combat-proof.mjs
LIFE_ZERO_PORT=4182 node tests/story-proof.mjs
node tests/proof-book.mjs
```
