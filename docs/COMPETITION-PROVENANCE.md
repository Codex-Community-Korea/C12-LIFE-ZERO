# LIFE ZERO · 대회 제출 출처 기록

Campus War: AI Game Build · C12 LIFE ZERO · 2026년 12월 20일

## AI 사용과 제작 범위

AI를 사용하는 작업은 **OpenAI ChatGPT, OpenAI Codex, OpenAI 생성 모델**로 한정한다. Claude Code, Gemini, Cursor AI, GitHub Copilot, PixelLab 및 기타 외부 LLM은 이 프로젝트의 AI 보조 작업에 사용하지 않는다. 게임 코드와 커스텀 자산은 대회 중 제작한 결과를 사용한다. 공개 라이브러리는 버전과 라이선스를 기록한다.

| 도구 | 이 저장소에서 확인할 수 있는 용도와 기록 |
|---|---|
| OpenAI ChatGPT | 대회 중 DNA 참조 규칙과 검사 모듈 작성. [통합 어댑터 지침](../life-zero-dna/INTEGRATE.md) · [참조 모듈](../life-zero-dna/engine.ts) |
| OpenAI Codex | 게임 구현, 서사, DNA·전투·외형·엔딩 통합, 코드 기반 그래픽·음향 제작, 회귀 테스트와 제출 문서 작성. [개발 기록](DEVLOG.md) |
| OpenAI ImageGen | 팀 C12의 필드 원화 1장과 성장 시트 3장 제작. [원화 제작 기록](../art-pack-01/LIFE_ZERO_Art_Pack_01/ASSET_NOTES.txt) |
| AI를 호출하지 않는 도구 | Phaser, Node.js, npm, TypeScript, Vite, Playwright, Chromium, Git 및 GitHub CLI. 빌드·실행·검증·버전 관리에 사용. [의존성 및 라이선스](../README.md#제작-출처-및-라이선스) |

## 자산과 라이선스

- 진행 시간 조정, 전투 연습, 균열과 두 인장은 OpenAI Codex로 기존 게임에 추가했다. 균열과 빛 연결은 Phaser Graphics로 그리며 기존 전투 애니메이션과 합성음을 재사용한다. `docs/screens/pace-*.jpg`는 프로덕션 빌드의 Playwright 캡처다. 새 외부 음원, 모델, 이미지, 글꼴이나 의존성을 추가하지 않았다.

- [LIFE ZERO Art Pack 01](../art-pack-01/LIFE_ZERO_Art_Pack_01)은 팀이 공급한 OpenAI ImageGen 원화다. 별도 제3자 이용허락은 명시되어 있지 않다.
- [성장 프레임 처리](../src/art/growth.ts)와 [DNA 초상 합성](../src/dna-portrait.ts)은 대회 중 작성한 코드다. 원본 PNG를 그대로 두고 게임 화면에서 성장 프레임과 DNA 레이어를 합성한다.
- 대체 배경·캐릭터·아이콘과 음향은 저장소의 Canvas 드로잉, SVG 아이콘, Web Audio 합성 코드에서 생성한다. 게임 캡처는 Chromium에서 직접 실행한 화면이다.
- 배포되는 런타임 고지는 [THIRD-PARTY-NOTICES.txt](../public/THIRD-PARTY-NOTICES.txt)에 있다. 간접 의존성의 버전·출처는 [package-lock.json](../package-lock.json)에 있다.

| 원본 파일 | SHA-256 |
|---|---|
| `characters/dna-amber-growth.png` | `cdb00e5d1ef3c4b08ce9eecef7d1b4ff56866470b5eb4c37bab76435d46b6432` |
| `characters/dna-cyan-growth.png` | `8c7f0978999fb89b2d4dd88baa2e5f6e2b53f32426f51f43b7409cc08d047bf5` |
| `characters/dna-violet-growth.png` | `7f183a7f44beb1b53810f8c881eff90465f412441ca3ce522de541c317c64734` |
| `environment/main-field.png` | `4df7b325c5636a7b776989f6fe45038b6eee6506e44c4597664f7078485173c6` |

## 원본 AI 기록과 개발 이력

- 프로젝트의 ChatGPT 대화, Codex 세션과 병렬 작업 기록, ImageGen 생성 기록은 원본이 기록된 위치에서 그대로 보존한다. 제출용으로 내보낸 원본 사본은 공개 Git 기록 밖에 둔다. 저장소 안에 잠시 보관할 경우 Git에서 제외된 `submission-private/`를 사용하고, 제출이 필요한 경우 팀이 관리하는 비공개 제출 경로를 사용한다.
- 공개 개발 이력은 [개발 로그](DEVLOG.md)와 Git 커밋에서 확인한다. `937c34a`는 팀 정보, `05ca5d7`은 실시간 액션 마일스톤, `03356c0`은 키보드 전투·DNA 외형·엔딩 마일스톤이다. 기존 이력을 유지하고 후속 작업은 새 커밋에 남긴다.
- 이 문서는 공개 출처 요약이다. 프로젝트 외부의 AI 원본 기록을 모두 열람하거나 내보내기 완료 여부를 확인할 수 없었다. 제출 시 원본의 범위와 첨부 여부는 팀이 보유한 기록과 대조한다.

## THE FIRST LIFE 추가 제작분

- 2026년 12월 20일 같은 행사 저장소에서 `03356c0`과 출처 문서 커밋 `d10cac1`을 이어 개발했다. OpenAI Codex와 병렬 Codex 작업으로 시뮬레이션, 연출, 그림 및 테스트의 파일 소유권을 나눴다. Game Studio의 Phaser, UI, 스프라이트 및 플레이테스트 작업 지침을 참고했다.
- [창조주](../src/art/creator.ts), [소환수](../src/art/familiars.ts), [풍경과 지형물](../src/art/sanctuary.ts)은 이번 세션에서 작성한 Canvas 드로잉이다. 팀의 OpenAI ImageGen 성소 원화와 대회 중 만든 배경 위에 배치한다. 원본 파일과 이전 모드의 성장 시트를 보존했다.
- 타이틀, 탄생, 캠프, 상인, 결전 및 엔딩 음악과 발소리는 [Web Audio 합성 코드](../src/audio.ts)로 제작했다. 외부 샘플, 모델 호출, 새 라이브러리를 추가하지 않았다. 새 스크린샷은 프로덕션 빌드 플레이 화면이다.

## 자유 탐험과 전투 연출 추가분

- OpenAI Codex가 같은 대회에서 구현한 건너뛰기 가능한 탐험 목표, 재방문, 별자리 퍼즐, 동료 전술과 입력 개선을 기존 프로젝트에 통합했다. 병렬 Codex 작업은 동료·전투 전술, Phaser 애니메이션, 합성 음향과 연출로 나눴다.
- 창조주·소환수의 추가 동작과 보스 변신은 Canvas 관절과 Phaser 도형, 마법진과 계약 효과는 도형과 CSS, 음향은 Web Audio 합성으로 제작했다. 새로운 외부 파일과 의존성은 추가하지 않았다. 원본 원화와 라이선스 고지를 유지했다. 개발 로그의 플레이 화면은 로컬 프로덕션 빌드에서 Chromium으로 캡처했다.

## 기본 모드 DNA 검증 자료

- OpenAI Codex로 기존 UI와 전투 수치 표시, Playwright 검사 및 보고서 생성 코드를 작성했다. 원화, 외부 라이브러리, 음원과 라이선스에는 변경이 없다. 비공개 작업 내역과 저장본은 로컬에 보존한다.
- [게임 화면과 관측 자료](proof/)는 이 팀의 Chromium 프로덕션 실행에서 수집한 JPG와 검증용 JSON이다. [검증서](../output/pdf/LIFE-ZERO-DNA.pdf)는 기존 Playwright와 Chromium의 인쇄 기능으로 제작하고 Poppler로 렌더링해 확인했다. 한국어 본문에는 운영체제 기본 글꼴을 사용했다. 게임 배포물에 글꼴 파일이나 문서 제작 도구를 추가하지 않았다.

## 심판의 날 추가분

- OpenAI Codex로 타락한 상인의 저울과 거짓 창조주의 날개에 관절 움직임을 더하고, 생명을 거두는 자의 두 낫과 유리 심장을 Canvas 코드로 그렸다. 입자와 조명은 기존 Phaser 렌더러로 구현했다. 사슬전과 세 형태의 음악, 공격·패리·승리 효과음은 Web Audio로 직접 합성했다.
- [결전 자료](JUDGMENT.md)의 JPG는 팀의 프로덕션 웹 게임을 Chromium에서 실행해 얻었다. 외부 음원, 영상, 생성 서비스와 의존성 추가는 없다. 개인 AI 기록과 테스트 저장본은 공개 자료에 포함하지 않는다.

## 2026-12-20 · 한국어 내레이션과 시즌 2 영상

- 팀이 대회 현장에서 제작한 `LIFE_ZERO_CINEMATICS_PACK`의 `INTEGRATE.md`와 `docs/LIFE_ZERO_Cinematic_Production_Notes.txt`에 따라 게임용 파일만 복사했다. 원본 자료와 AI 작업 기록은 로컬에 보존한다. 편집용 장문 음성과 시연용 타임라인, 개인 로그는 배포하거나 커밋하지 않는다.
- [오프닝](../public/cinematics/opening.mp4)과 [시즌 2 티저](../public/cinematics/ending-teaser.mp4)는 각각 9초, H.264 1920×1080 30fps 무음이다. 팀의 OpenAI ImageGen 원화와 ChatGPT가 작성한 모션 그래픽을 제작 단계에서 FFmpeg로 합성했다. 티저는 후속작의 콘셉트 영상이다. FFmpeg 실행 파일과 라이브러리는 게임에 포함하지 않았다.
- [오프닝 질문](../public/cinematics/opening-narration.mp3)과 [결말 질문](../public/cinematics/ending-narration.mp3)은 [OpenAI.fm](https://www.openai.fm/)의 GPT-4o mini TTS, Cedar로 만든 OpenAI AI 생성 음성에서 분리한 한국어 클립이다. 각각 약 7.3초, 5.6초다. 재생 화면과 README에 AI 생성을 표시한다. 별도 외부 음원이나 제3자 허가 조건은 팀의 제공 기록에 기재되지 않았다.
- Codex가 기존 Phaser 게임과 HTML 미디어 재생을 연결했다. 외부 런타임, 음악, 폰트, 패키지 추가는 없다. 원본과 `public`, `dist`에서 네 파일을 각각 `cmp`로 대조했다.

| 게임용 파일 | SHA-256 |
|---|---|
| opening.mp4 | `32e6c7fda6a43b79c12edcbbc78fb5cd4aaeddf51c31d53669e2e5fe4f98b778` |
| opening-narration.mp3 | `a49f811c018289f1596f1e6c63265e25b8136e0c4e8516ff0b6f7ef45b0b25cd` |
| ending-teaser.mp4 | `6fb709de9b88789448f266522ebbe6dc6449b56cf12cee0e581dd3c6f29ad2b9` |
| ending-narration.mp3 | `34fad0cfb6e6c6402889e00c714c392655925b9e80d5b5e9cd6780416d7c236e` |
