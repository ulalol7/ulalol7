# ✈️ 여행 일정 플래너

여행 기간을 입력하면 날짜별 시간표가 만들어지고, 마우스로 드래그해서 일정 블록을 추가하는 데스크톱 중심 웹앱입니다.
백엔드 없이 브라우저(localStorage)에 자동 저장됩니다.

## 실행 방법

```bash
cd travel-planner
npm install
npm run dev
```

터미널에 나오는 주소(기본 http://localhost:5173)를 브라우저로 여세요.

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm run build` | 타입 검사 + 배포용 빌드(`dist/`) |
| `npm run preview` | 빌드 결과 미리보기 |
| `npm test` | 단위 테스트(Vitest) |

## 사용법

| 조작 | 동작 |
| --- | --- |
| 빈 칸 위아래 드래그 | 일정 블록 생성 → 바로 제목 입력 (Enter 저장, Esc 취소) |
| 빈 칸 클릭 | 1시간 블록 생성 (선택된 블록이 있으면 선택 해제만) |
| 블록 드래그 | 이동 (다른 날짜로도), Alt+드래그는 복제 |
| 블록 위/아래 가장자리 드래그 | 길이 조절 |
| 드래그 중 Esc | 원위치로 취소 |
| 더블클릭 / 선택 후 Enter | 상세 패널 (장소, 메모, 비용, 링크, 체크리스트) |
| Delete / Backspace | 삭제 (토스트에서 되돌리기) |
| Ctrl+Z / Ctrl+Shift+Z (Ctrl+Y) | 실행 취소 / 다시 실행 |
| Ctrl+C → 날짜 열 클릭 → Ctrl+V | 그 날짜의 같은 시각에 붙여넣기 |
| 방향키 | ↑↓ 시간 한 칸, ←→ 하루 이동 |
| "종일" 줄 가로 드래그 | 숙소 등 여러 날짜에 걸친 일정 |

입력창에 글자를 쓰는 중에는 Ctrl+Z, Delete 등이 글자 편집에만 적용됩니다.

## 구조

```
src/
  types.ts                 데이터 타입 (Trip, TripEvent, AllDayEvent)
  lib/
    timeGrid.ts            픽셀↔시간 변환, 스냅, 드래그 범위 계산 (순수 함수)
    layout.ts              겹침 레이아웃(구글 캘린더 방식), 종일 막대 줄 배정
    dates.ts               날짜 유틸 (로컬 날짜 파싱으로 시간대 버그 방지)
    pointerSession.ts      Pointer Events + setPointerCapture 드래그 세션, 자동 스크롤, Esc 취소
    storage.ts             localStorage 저장/마이그레이션, JSON 가져오기 검증
    money.ts, categories.ts
  store/
    useStore.ts            Zustand 스토어 + undo/redo 기록 + 자동 저장
    actions.ts             일정 생성/이동/삭제/복사 등 동작
  components/
    TripListPage, TripForm, TripPage, TopBar,
    TimeGrid, EventBlock, AllDayRow, DetailPanel,
    ChecklistEditor, LinksEditor, PrintView, Modal, Toast
```

### 설계 메모
- 시간은 자정 기준 분(0~1440) 정수로 저장합니다. 블록은 자정을 넘지 않으며, 야간 이동은 두 블록으로 나눠 입력합니다.
- 실행 취소는 여행 데이터 전체의 스냅샷으로 관리합니다(최대 100단계). 텍스트 입력은 포커스가 빠질 때 한 단계로 기록됩니다.
- 드래그 중 미리보기는 컴포넌트 로컬 상태로만 그리고, 마우스를 놓을 때 한 번만 스토어에 반영합니다.
- 비용 합계는 통화별로 따로 더합니다(환율 변환 없음). 날짜 헤더 합계에는 시간 일정만, 상단 총합에는 종일 일정(숙소 등) 비용도 포함됩니다.
- 인쇄 시 4일씩 페이지를 나눠 A4 가로로 출력합니다.
