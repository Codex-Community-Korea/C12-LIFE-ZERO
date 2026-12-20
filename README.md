# LIFE ZERO — THE FIRST LIFE · 라이프 제로 — 최초의 생명

**Campus War: AI Game Build** · 2026년 12월 20일 · 서울대학교 39동

| 조 | 팀 번호 | 팀명 |
|---|---|---|
| C조 | C12 | LIFE ZERO |

한 번 나눠 준 빛은 다시 별로 돌아오지 않습니다. 세 생명을 만든 창조주가 엿새 동안 그들과 함께 살아가며, 마지막 날엔 자신이 만든 생명을 어디까지 책임질지 결정하는 1인용 판타지 액션 어드벤처입니다.

![LIFE ZERO 타이틀](docs/screens/first-title.jpg)

## 로컬 실행

대회 환경의 Node.js 26.13.1과 npm 11.20.0에서 검증했습니다. 처음 설치하는 경우 `npm ci` 후 `npm run dev`로 시작합니다. 프로덕션은 `npm run build` 후 `npm run preview`로 엽니다.

[새 게임](http://127.0.0.1:5173/)에서 창조주의 외형을 정하고 세 빛에 이름과 소명을 부여합니다. 브라우저 소리 정책상 첫 입력부터 합성 음악이 시작됩니다. 창조주의 두 외형은 능력이 같습니다. 키보드와 마우스가 있는 가로 화면을 권장합니다.

## 창조주의 조작

| 기본 조작 | 동작 |
|---|---|
| 우클릭 / 길게 누르기 | 장애물을 돌아 목적지로 이동 / 커서를 계속 따라가기 |
| 좌클릭 / 길게 누르기 | 조준 공격 / 3타 연격 |
| Q / W / E / R | 빛살 돌진 / 선택한 동료와 DNA 공명 / 반격 자세 / 에너지 100% 궁극기 |
| A / S | 소환수 재집결 / 즉시 정지 |
| D / Space | 커서 방향 방어와 패리 / 짧은 무적 회피 |
| F | 가까운 사물 조사, 동료 부르기, 밤을 마친 뒤 출발 |
| 1 / 2 / 3 | 공명할 동료 선택. 창조주를 계속 조작합니다. 대화 중에는 답변 선택 |
| Tab / M / I | DNA와 기억 / 발견한 지역과 일지 / 소지품·대장간 |
| Esc | 일시정지, 창 닫기, 영상 건너뛰기 |
| Enter | 선택 확인, 영상 다음 장면 |

설정에서 음량과 화면 흔들림을 바꿀 수 있습니다. WASD 프리셋에서는 J 공격, K 공명, L 방어, C 재집결, X 정지입니다. 방향키와 마우스 공격도 사용할 수 있습니다.

## 첫 여정

- 첫 샘까지 걸어가 F를 누릅니다. 1~3으로 선택한 동료가 대화에 참여합니다. 숲의 노래와 유적의 비문에 귀 기울이세요. 어떤 동료가 나서는지에 따라 숨은 길이 열립니다.
- 탄생 한 번은 LIFE CORE 6%, 성장 한 단계는 4%, 장비 강화는 3%와 광석·금화 합계 4개를 씁니다. 결전 전 공명 각성에는 8%가 필요합니다. 코어가 줄면 풀과 빛이 바래고 적이 더 멀리서 달려듭니다. 소모 없이 통과할 방법이 항상 있습니다.
- 밤마다 함께할 동료를 최대 둘 고릅니다. 세 번 성장하면 성년입니다. 공동 활동은 유대 15, 활동은 신뢰 10을 올립니다. 불가에서 이야기를 듣거나 식량을 나누면 관계가 달라집니다. 대화와 거래는 유전자를 바꾸지 않습니다.
- 셋째 밤에는 누구든 한 명당 금화 16개에 보내거나 거절할 수 있습니다. 떠난 동료의 이름, 몸, 성장, 경험이 결전까지 이어집니다. 세 명을 모두 보내면 창조주는 홀로 싸우고 W는 스스로 회복하는 파동이 됩니다.
- 결전에서 동료의 공격 직후 노출된 사슬을 공격하세요. 패리 후 가까이에서 F로 이름을 부를 수도 있습니다. 모든 사슬을 해결해야 상인과 싸울 수 있습니다.
- 보스의 푸른 공격은 금빛으로 변하는 순간 쳐내세요. 붉은 공격은 피하고, 고리의 안쪽은 안전합니다. 두 번째 형태부터는 두 번 대처해야 갑주가 열립니다. 열린 순간 강한 기술로 반격하세요.

[창조의 성소](docs/screens/first-sanctuary.jpg) · [첫 대화](docs/screens/first-dialogue.jpg) · [세 동료의 귀환](docs/screens/first-chains.jpg) · [개발 기록](docs/DEVLOG.md)

<details>
<summary>결말 조건과 저장 방식</summary>

- **THE GOD** — 승리 후 모든 생명의 운명을 직접 정합니다.
- **THE FREEDOM** — 승리 후 자유를 선택합니다. 한 명이라도 판매했거나 아직 성년이 아닌 동료가 있을 때 열립니다.
- **THE FIRST FAMILY** — 아무도 팔지 않고 모두 성년으로 키워 보스를 이긴 뒤 자유를 선택합니다. 신뢰 수치에 별도 제한은 없습니다.
- 각 엔딩은 10개 장면, 약 50~51초이며 LIFE ZERO II의 짧은 예고를 포함합니다.

기본 모드는 브라우저의 같은 사이트와 주소 매개변수별로 한 판을 자동 저장합니다. 다시 열면 타이틀에서 **이어하기**를 선택하세요. 새 게임에서 창조주를 고르면 이전 기록을 덮어씁니다. [고정 시드 12](http://127.0.0.1:5173/?seed=12)는 별도 저장 공간을 쓰며 같은 DNA를 재현합니다. 저장소 차단이나 브라우저 데이터 삭제 시 이어하기를 보장할 수 없습니다.

기존 [실시간 원정](http://127.0.0.1:5173/?mode=legacy)과 [턴제](http://127.0.0.1:5173/?mode=classic)는 이전 세션 저장과 판매 규칙을 유지합니다. 이전 버전의 테스트는 해당 모드에서 실행합니다.
</details>

## 검사

```sh
npm run check
npm test
node life-zero-dna/check.mjs
npm run build
npm run test:e2e
LIFE_ZERO_PREVIEW=1 npm run test:e2e
```

단위 테스트는 Node의 TypeScript 지원을 사용합니다. 브라우저 테스트에는 Playwright Chromium이 필요합니다. 기존 로컬 서버를 재사용하며 없으면 테스트 중 Vite를 실행합니다. 캡처는 `test-results/`에 생성됩니다. 마지막 명령은 4173번 포트에서 빌드 결과를 검증합니다. 이미 같은 프로젝트의 프로덕션 미리보기를 실행 중이면 해당 포트를 `LIFE_ZERO_PORT`로 지정해 재사용할 수 있습니다.

조작과 엔딩 경로만 재검사하려면 빌드 후 `LIFE_ZERO_PREVIEW=1 npm run test:e2e -- first-controls.spec.ts journey.spec.ts`를 실행합니다. `journey.spec.ts`는 시드 12에서 세 자리의 판매 여부를 조합한 8가지 여정을 새 게임부터 진행합니다. 각 판매 자리와 사슬전 참여, 세 형태의 공략, 엔딩 종류와 별의 고갈을 확인합니다. 전투는 브라우저의 가상 시계를 사용합니다.

## 삽화와 음원 교체

현재 팀 C12가 공급한 [LIFE ZERO Art Pack 01](art-pack-01/LIFE_ZERO_Art_Pack_01/ASSET_NOTES.txt)의 필드와 세 계열의 성장 원화를 사용합니다. 원본 PNG는 대회 중 OpenAI ImageGen으로 제작한 팀 자산이며, 별도의 제3자 이용허락은 명시되어 있지 않습니다. `src/art/growth.ts`가 로드 시 투명 영역을 검사해 12개의 Phaser 프레임을 만듭니다. 발밑 중앙이 기준점이며 직업과 외형은 독립입니다. 기존 원정과 턴제는 성장 시트를 사용합니다. 기본 모드의 창조주와 6종의 소환수는 이번 개발 중 작성한 관절 애니메이션과 DNA별 Canvas 원화로 표현합니다. 전투·초상·판매 후 재회에 같은 외형을 적용합니다. 추가 레이어는 Codex로 작성한 Canvas 렌더러가 실행 중에 합성합니다. 원본 파일을 보존합니다.

`src/assets.ts`가 키와 대체 그림을 관리합니다. `public/assets/`에 아래 이름으로 원본을 넣고 Vite를 재시작하거나 다시 빌드하세요. 이미지는 WebP, PNG, JPG 순서로 조회합니다. 각 파일은 선택 사항입니다. 캐릭터와 적은 투명 여백까지 포함한 비율을 맞춥니다.

| 경로 또는 파일명 | 용도와 권장 크기 |
|---|---|
| environment/title, field, battle | 1600×900 배경. 타이틀 창조주와 전투 인물은 별도 레이어 |
| characters/creator | 660×460 창조주 |
| characters/dna-{계열}-growth | amber, cyan, violet. 2172×724 원본과 동일한 배치로 빛·유년·성장·성년 네 단계를 왼쪽부터 배치 |
| characters/{직업}-{단계}-{색상} | 시트보다 우선하는 개별 360×400 그림. 직업은 warrior, farmer, miner. 단계는 빛부터 0~3, 색상은 새벽·달빛·꿈결 순서로 0~2 |
| characters/{직업}-{단계} | 색상별 파일이 없을 때 공용 그림. 예를 들어 warrior-3.png |
| enemies/merchant, sovereign | 780×620 상인과 지배자 |
| endings/control, freedom, rescue, defeat, signal | 1600×900 완성 장면. 본문 패널은 오른쪽, 신호 자막은 왼쪽 |
| audio/ | select, birth, work, forge, deal, attack, defend, heal, danger, defeat, ending, signal, dash, critical, impact, skill, phase, evolve, interact 중 하나. mp3, ogg, wav 순서 |
| ui/ | 추후 UI 원화용 예약 폴더. 현재 문양과 아이콘은 src/icons.ts에서 직접 그림 |

새로 공급한 원화와 음원은 사용 전에 출처·제작일·권리 조건을 이 문서에 추가합니다.

## 제작 출처 및 라이선스

AI 사용 범위, 원본 원화 확인값, 개발 이력과 AI 기록 보존 방식은 [대회 제출 출처 기록](docs/COMPETITION-PROVENANCE.md)을 참고하세요.

이번 개선은 OpenAI Codex로 구현했고, ChatGPT로 제작된 대회 중 DNA 참조 모듈과 팀의 OpenAI ImageGen 원화를 활용했습니다. 대회 이전 게임 코드, 게임용 커스텀 자산, 외부 생성 AI는 이번 작업에 추가하지 않았습니다. [대회 주최 측 공지](https://luma.com/bwj3nat2)

게임 코드, 한글 서사, 일러스트 대체 화면, 아이콘, 합성 음향은 2026-12-20 이 저장소에서 OpenAI Codex로 새로 작성했습니다. 배경과 캐릭터는 `src/art/`의 Canvas 드로잉, 아이콘은 SVG, 음향은 Web Audio에서 직접 합성합니다. 대기·탐험·전투·보스의 적응형 음악과 환경음은 코드로 생성합니다. 외부 게임 원화·음원·폰트 파일을 포함하지 않습니다. 글꼴은 기기의 시스템 글꼴을 사용합니다. 캡처는 이 게임을 Playwright에서 직접 실행한 결과입니다. 게임 실행 중 외부 AI나 원격 서비스가 필요하지 않습니다.

| 의존성 및 출처 | 라이선스 | 용도 |
|---|---|---|
| [Phaser 4.3.0](https://github.com/phaserjs/phaser) | MIT | 장면, 캔버스 렌더러, 카메라, 트윈, 텍스처 |
| [EventEmitter3 5.0.4](https://github.com/primus/eventemitter3) | MIT | Phaser 내부 이벤트 |
| [TypeScript 7.1.2](https://github.com/microsoft/TypeScript) | Apache-2.0 | 타입 검사 |
| [Vite 8.4.4](https://github.com/vitejs/vite) | MIT | 로컬 서버 및 정적 빌드 |
| [Playwright Test, Playwright, Playwright Core 1.66.1](https://github.com/microsoft/playwright) | Apache-2.0 | Chromium 플레이 및 화면 검증 |
| [Chromium](https://www.chromium.org/) | BSD 계열 및 구성 요소별 라이선스 | 테스트 전용 브라우저, 게임에 미포함 |
| [Node.js](https://nodejs.org/) | MIT 및 구성 요소별 라이선스 | 개발 환경, 내장 테스트 러너 |

런타임 MIT 고지는 [THIRD-PARTY-NOTICES.txt](public/THIRD-PARTY-NOTICES.txt)에 포함되며 빌드에 복사됩니다. [package-lock.json](package-lock.json)에 npm 레지스트리의 간접 의존성별 버전·출처·무결성·라이선스가 기록되어 있습니다. 간접 개발 도구는 번들링(Rolldown·Oxc), CSS 처리(Lightning CSS·PostCSS), 파일 탐색 및 감시, 소스맵, 플랫폼별 실행 파일을 지원합니다.
