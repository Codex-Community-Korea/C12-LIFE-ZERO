# LIFE ZERO — THE FIRST LIFE · 라이프 제로 — 최초의 생명

**Campus War: AI Game Build** · 2026년 12월 20일 · 서울대학교 39동

| 조 | 팀 번호 | 팀명 |
|---|---|---|
| C조 | C12 | LIFE ZERO |

텅 빈 별에서 세 생명에게 이름을 지어 주는 1인용 전략 RPG입니다. 엿새를 함께 보낸 뒤, 그들의 내일을 누가 결정할지 선택합니다.

![타이틀](docs/screens/title.jpg)

## 로컬 실행

Node.js 26.13.1과 npm 11.20.0에서 검증했습니다. 패키지가 이미 설치된 대회 환경에서는 `npm run dev`만 실행하세요. 새 환경에서는 먼저 `npm ci`를 실행합니다.

```sh
npm run dev
```

기본 주소는 [http://127.0.0.1:5173/](http://127.0.0.1:5173/)입니다. 기본 모드는 실시간 액션입니다. [고정 시드 12](http://127.0.0.1:5173/?seed=12)는 같은 DNA를 재현합니다. [기존 턴제 모드](http://127.0.0.1:5173/?mode=classic&seed=12)는 기존 시드와 세션 저장을 사용합니다.

| 입력 | 동작 |
|---|---|
| WASD 또는 방향키 | 이동 |
| J / 마우스 왼쪽 | 바라보는 방향 / 조준 방향 공격. 연속 입력으로 3타 콤보 |
| K | DNA 본능과 원소에 따른 능력 |
| L / 마우스 오른쪽 | 정면 방어. 피격 직전 L로 패리 |
| Space | 현재 이동 방향으로 대시하며 짧게 회피 |
| Q / H / R | 직업별 공격과 방벽·치유, 유대로 강화되는 공명 |
| 1 / 2 / 3 | 조작하는 동료 교대 |
| E / F | 대장간·봉인석·동료 상호작용, 일과 기록에서 다음 장면으로 |
| Tab / Esc | 탐험에서 DNA 검사, 일시정지 또는 창 닫기 |

- 매일 세 구역을 탐험합니다. 구역 목표에 따라 전투로 길을 열거나 순찰을 피해 봉인을 해제할 수 있습니다. 지도의 붉은 점은 적, 금빛 점은 남은 봉인입니다.
- 탐험 입구의 별빛 대장간에서 담당 동료를 최대 둘 고르고 장비를 강화하세요. 하루 탐험을 끝내면 기존 활동·자원·성장 규칙을 한 번 적용합니다. 같은 둘이 두 번 함께 활동하면 전투 방어가 2 오릅니다.
- 동료는 DNA와 기억에 따라 추격, 협공, 엄호, 치유를 선택합니다. Q로 표식한 적에게 주는 동료 피해가 늘어납니다. 신뢰 60 이상인 농부는 생명이 위험할 때 도움을 줍니다.
- 결전의 타락한 상인, 생명을 거두는 자, 거짓 창조주는 서로 다른 공격을 사용합니다. 푸른 예고는 패리 가능, 붉은 예고는 회피 전용입니다. 두 번째 형태부터는 연속해서 두 번 대처한 뒤 갑주가 열립니다. 갑주가 열리면 가까이서 반격하세요.
- 매각된 동료도 원래 외모와 직업으로 결전에 나타납니다. 관계에 따라 귀환하거나, 망설이다 지배자를 돕거나, 직접 공격합니다. 패리 직후 또는 망설일 때 가까이에서 E로 말을 걸 수 있습니다. 한 번 저항한 동료는 결전 중 관계에 따라 구출할 수 있습니다.
- 시드를 지정하지 않으면 새 세계마다 난수 시드를 생성합니다. 동료 DNA가 종족과 체형, 머리·눈·피부·의상 색, 오라와 원소를 결정합니다. 성장하거나 직업·편이 달라져도 이 개체의 특징을 재사용합니다.
- 같은 탭에서 새로고침하면 완료한 탐험 구역, 명부와 진행 기록을 이어갑니다. 진행 중인 탐험 구역은 입구에서 시작합니다. 키보드·마우스 가로 화면을 권장합니다.

[실시간 탐험](docs/screens/action.jpg) · [DNA 검사](docs/screens/dna.jpg) · [매각 동료](docs/screens/sold-original.jpg) · [개발·검증 기록](docs/DEVLOG.md)

<details>
<summary>결말 조건과 검증용 진행 순서</summary>

기존 턴제 모드에서 기본 직업으로 1·2번 → 2·3번 → 3·1번을 선택합니다. 거래 거절 후 위 순서를 반복하거나, 3번을 넘기고 1·2번을 남은 사흘 동안 선택합니다. 마지막 밤에 갑옷 1회, 이후 칼날을 가능한 만큼 강화합니다. 강한 공격을 막고 가벼운 공격에 맞춰 회복합니다. 실시간 모드에서도 같은 활동 조합·거래 조건으로 결말이 열립니다.

- 권능 유지 → 영원한 정원 · THE GOD
- 권능 포기 → 주인 없는 봄 · THE FREEDOM
- 매각 없이 모두 성년이며 신뢰가 70 이상인 상태에서 권능 포기 → 나의 첫 번째 생명 · THE FIRST FAMILY
- 공동 생명 0 → 빛이 꺼진 자리. 준비 상태를 보존한 채 결전을 다시 시도할 수 있습니다.

실시간 모드의 각 엔딩은 49초 시네마틱으로 이어집니다. Enter로 한 컷씩 넘기고 Esc로 건너뛸 수 있습니다. 결말 화면에서 다시 보기와 **신호 듣기**를 선택할 수 있습니다. [숨겨진 결말](docs/screens/rescue.jpg) · [후속작 장면](docs/screens/signal.jpg)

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

단위 테스트는 Node의 TypeScript 지원을 사용합니다. 브라우저 테스트에는 Playwright Chromium이 필요합니다. 기존 로컬 서버를 재사용하며 없으면 테스트 중 Vite를 실행합니다. 캡처는 `test-results/screens/`에 생성됩니다. 마지막 명령은 4173번 포트에서 빌드 결과를 검증합니다. 일반 실행은 `npm run preview`를 사용합니다.

## 삽화와 음원 교체

현재 팀 C12가 공급한 [LIFE ZERO Art Pack 01](art-pack-01/LIFE_ZERO_Art_Pack_01/ASSET_NOTES.txt)의 필드와 세 계열의 성장 원화를 사용합니다. 원본 PNG는 대회 중 OpenAI ImageGen으로 제작한 팀 자산이며, 별도의 제3자 이용허락은 명시되어 있지 않습니다. `src/art/growth.ts`가 로드 시 투명 영역을 검사해 12개의 Phaser 프레임을 만듭니다. 발밑 중앙이 기준점이며 직업과 외형은 독립입니다. 실시간 인물과 DNA 창·엔딩 초상은 같은 성장 프레임과 DNA별 색, 머리, 체형, 종족, 의상, 오라 레이어를 사용합니다. 추가 레이어는 Codex로 작성한 Canvas 렌더러가 실행 중에 합성합니다. 원본 파일을 보존합니다.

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
