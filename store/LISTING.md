# 크롬 웹스토어 등록 자료 (v0.8.0)

개발자 대시보드의 각 탭에 그대로 붙여 넣을 내용입니다. `YOUR_EMAIL@example.com` 은 본인 이메일로 바꾸세요.

---

## 0. 올리기 전 준비

| 할 일 | 방법 |
|---|---|
| 개발자 등록 (한 번만) | https://chrome.google.com/webstore/devconsole → 약관 동의 → 등록비 5달러 결제. 등록 전용 이메일을 새로 만드는 것을 권장 (등록 후 이메일 변경 불가) |
| 구글 계정 2단계 인증 | 켜 두기 (스토어에 올릴 때 요구될 수 있음) |
| 개인정보처리방침 공개 주소 | 아래 "개인정보처리방침 올리기" 참고 → `https://sotisz.github.io/spend-tracker-for-steam/privacy.html` |
| 업로드 파일 | `python3 build.py` → `dist/spend-tracker-0.8.0.zip` |
| 이메일 바꾸기 | `docs/privacy.html` 의 `YOUR_EMAIL@example.com` 2곳 |

### 개인정보처리방침 올리기 (GitHub Pages, 무료)
1. GitHub에 **공개(Public)** 저장소 `sotisz/spend-tracker-for-steam` 만들기 (무료 계정은 공개 저장소에서만 Pages 사용 가능)
2. 이 프로젝트 폴더를 올리기 (`dist/` 는 `.gitignore` 로 자동 제외)
3. 저장소 **Settings → Pages → Build and deployment**: Source `Deploy from a branch`, Branch `main`, 폴더 `/docs` → Save
4. 1~2분 뒤 `https://sotisz.github.io/spend-tracker-for-steam/privacy.html` 이 열리는지 확인

---

## 1. 패키지 (Package)
`dist/spend-tracker-0.8.0.zip` 업로드

---

## 2. 스토어 등록정보 (Store listing)

**기본 언어**: 한국어 → 오른쪽 위 언어 선택에서 English, 日本語, 中文(简体) 추가

**이름**: Spend Tracker for Steam *(manifest의 `_locales` 에서 자동으로 들어감)*

**요약**: `_locales` 의 설명이 자동으로 들어감

**카테고리**: 목록에서 "도구(Tools)" 계열 선택

### 상세 설명 — 한국어
```
스팀에 지금까지 얼마를 썼는지, 어떤 해에 어떤 게임을 샀는지 한눈에 보여 주는 확장 프로그램입니다.

스팀 구매 내역 페이지(store.steampowered.com/account/history)에서 오른쪽 아래 "지출 분석" 버튼을 누르면 됩니다.

■ 주요 기능
• 실제 결제 금액: 카드·간편결제에서 빠져나간 돈에서 돌려받은 환불을 뺀 금액
• 연도별 보기: 막대 차트와 표, 연도를 누르면 그해에 산 게임 목록
• 게임별 보기: DLC는 본편 아래로 묶어서, 게임을 누르면 언제 무엇을 샀는지
• 여러 게임을 한 번에 결제한 건도 영수증 금액 기준으로 게임마다 나눔
• 선물 포함/제외 토글 (기본: 제외)
• 정렬: 제목 오름·내림차순, 금액 큰·작은 순, 최근·오래된 구매순
• 통화가 여러 개면 통화별로 따로 계산
• 공유 이미지: 커뮤니티에 올리기 좋은 요약 카드 (금액 숨기기 가능, 저장·클립보드 복사)
• CSV 내보내기
• 한국어, English, 日本語, 简体中文

■ 개인정보
• 모든 계산은 브라우저 안에서만 이루어집니다.
• 어떤 정보도 개발자나 제3자에게 보내지 않습니다. 스팀 서버에만 요청합니다.
• 저장된 정보는 "저장된 정보 지우기" 버튼으로 언제든 지울 수 있습니다.

이 확장 프로그램은 Valve Corporation 및 Steam과 관계없는 비공식 도구입니다. Steam은 Valve Corporation의 상표입니다.
```

### 상세 설명 — English
```
See how much you have spent on Steam, and which games you bought in which year, at a glance.

Open your Steam purchase history page (store.steampowered.com/account/history) and click the "Spending" button in the bottom-right corner.

■ Features
• Actually paid: what was charged to your cards and payment apps, minus refunds you got back
• By year: bar chart and table; click a year to see what you bought
• By game: DLC grouped under its base game; click a game to see what you bought and when
• Multi-item purchases are split per game using the receipt amounts
• Include/exclude gifts toggle (excluded by default)
• Sort by title A–Z / Z–A, highest / lowest total, most recent / oldest purchase
• Separate totals for each currency
• Share image: a summary card for your community posts (amounts can be hidden; save or copy to clipboard)
• CSV export
• Korean, English, Japanese, Simplified Chinese

■ Privacy
• Everything is calculated inside your browser.
• Nothing is sent to the developer or to any third party. Requests go only to Steam's own servers.
• Delete all stored data at any time with the "Clear saved data" button.

This is an unofficial tool, not affiliated with Valve Corporation or Steam. Steam is a trademark of Valve Corporation.
```

### 이미지
| 항목 | 파일 | 규격 |
|---|---|---|
| 스토어 아이콘 | ZIP 안의 `icons/icon128.png` 자동 사용 | 128×128 |
| 스크린샷 (한국어) | `store/images/ko-1-years.png`, `ko-2-games.png`, `ko-3-gifts.png`, `ko-4-share.png` | 1280×800 |
| 스크린샷 (English) | `store/images/en-1-years.png`, `en-2-games.png`, `en-3-gifts.png`, `en-4-share.png` | 1280×800 |
| 작은 홍보 이미지 | `store/images/promo-small-440x280.png` | 440×280 |

스크린샷은 모두 **가짜 예시 데이터**로 만들었습니다 (실제 구매 내역 아님).

**공식 URL / 지원 URL**: `https://github.com/sotisz/spend-tracker-for-steam` (선택)

---

## 3. 개인정보 보호 (Privacy practices)

실제 대시보드는 **세 칸**입니다: 전용 목적 설명 / storage 사용 근거 / 호스트 권한 사용 근거 (호스트 권한은 한 칸에 모아서 적음)

### 전용 목적 설명
```
Shows the user's own Steam purchase history totalled by year and by game, directly on the Steam purchase history page (store.steampowered.com/account/history). All calculations happen locally in the browser; no data is sent to the developer or any third party.
```

### storage 사용 근거
```
Used only to save the user's settings (include-gifts toggle, sort order, hide-amounts option for the share image) and to cache receipt summaries and public Steam store data locally, so the next analysis does not request the same Steam pages again. Data stays in chrome.storage.local, is never synced or transmitted, and can be deleted with the "Clear saved data" button.
```

### 호스트 권한 사용 근거
```
1) https://store.steampowered.com/account/history* — The extension's only UI (a button and a results panel) is added to the user's own Steam purchase history page, where it reads the purchase history table to calculate totals. From this page it also reads the list of app IDs the signed-in user owns (store.steampowered.com/dynamicstore/userdata/) and public store data (api.steampowered.com) to link DLC to its base game. It runs on no other website.

2) https://help.steampowered.com/* — Reads the user's own Steam Support receipt pages for transactions listed in their purchase history, to get per-item amounts, gift status and app IDs. This is needed to split multi-item purchases per game and to identify gifts. Only receipt pages are requested, at most three at a time.

All requests go only to Steam's own servers. Nothing is sent to the developer or any third party.
```

> "호스트 권한으로 인해 자세한 검토가 필요합니다"라는 노란 경고는 호스트 권한이 있는 모든 확장에 나오는 안내입니다. 권한을 스팀 주소로 좁혀 두었으니 그대로 진행하면 됩니다.

### 원격 코드 (Remote code)
`아니요, 원격 코드를 사용하지 않습니다` (No, I am not using remote code)

### 데이터 사용 (Data usage)
**수집하는 데이터** — 아래 항목에 체크
- ☑ **금융 및 결제 정보** (Financial and payment information) — 구매 내역의 금액·거래를 브라우저 안에서 처리
- ☑ **웹사이트 콘텐츠** (Website content) — 구매 내역·영수증 페이지의 내용을 읽음

> 데이터를 밖으로 보내지 않더라도, 브라우저 안에서 처리하는 것도 공개 대상이라 체크합니다. 대시보드에 보이는 항목 이름이 조금 다르면 위 두 항목에 해당하는 것을 고르세요.

**인증** — 세 항목 모두 체크
- ☑ 승인된 사용 사례 외에는 제3자에게 사용자 데이터를 판매하거나 이전하지 않습니다
- ☑ 단일 목적과 관련 없는 목적으로 사용자 데이터를 사용하거나 이전하지 않습니다
- ☑ 신용도 판단이나 대출 목적으로 사용자 데이터를 사용하거나 이전하지 않습니다

### 개인정보처리방침 URL
`https://sotisz.github.io/spend-tracker-for-steam/privacy.html`

---

## 4. 배포 (Distribution)
- **결제**: 무료
- **공개 범위**: 처음에는 **비공개 링크(Unlisted)** 로 올려 지인 몇 명이 써 본 뒤 **공개(Public)** 로 바꾸는 것을 권장
- **지역**: 모든 지역

---

## 5. 테스트 안내 (Test instructions)
심사자가 확인할 수 있도록 적는 곳입니다. **본인 스팀 계정 정보는 절대 적지 마세요.**
```
This extension needs a Steam account that has at least one purchase.

1. Sign in at https://store.steampowered.com with any Steam account that has purchases.
2. Open https://store.steampowered.com/account/history/
3. Click the "Spending" button in the bottom-right corner.
4. Wait for the three steps to finish (the first run can take up to a minute while receipts are checked).
5. The panel shows totals, a chart by year, a list by game and an include-gifts toggle.

No data is sent outside the browser; all requests go to Steam's own servers.
A short demo video: <YouTube 미등록(unlisted) 링크를 넣으면 심사에 도움이 됩니다>
```

---

## 6. 제출 후
- **심사 제출(Submit for Review)** → 심사 기간은 상황에 따라 다름
- 통과 후 30일 안에 게시하지 않으면 초안으로 돌아감
- 업데이트: `manifest.json` 의 `version` 을 올리고 → `python3 build.py` → 새 ZIP 업로드 → 다시 심사
