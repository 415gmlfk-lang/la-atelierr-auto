# la-atelierr-auto

`@la.atelierr` 인스타그램 카드뉴스 자동 게시 (전부 무료 구성)

```
Claude 예약 작업 → content/날짜.json 저장
        ↓
GitHub Actions (정해진 시간)
  1. 카드 이미지 만들기 (scripts/render.js)
  2. images/ 에 올려서 공개 주소 만들기
  3. 인스타 캐러셀 게시 (scripts/publish.js, Meta Graph API)
  4. posted/ 에 게시 기록 남기기 (중복 게시 방지)
```

## 필요한 GitHub Secrets (Settings > Secrets and variables > Actions)

| 이름 | 값 |
|---|---|
| `IG_USER_ID` | 인스타 계정 ID (Meta 앱 대시보드에 표시되는 숫자) |
| `IG_ACCESS_TOKEN` | Meta에서 발급한 액세스 토큰 |

토큰은 **코드나 채팅에 절대 붙여넣지 마세요.** Secrets에만 넣습니다.

## 콘텐츠 파일 형식 (`content/YYYY-MM-DD.json`)

```json
{
  "no": 17,
  "title": "비가 그친 오후의 기록",
  "pages": [
    "창문을 열었더니\n젖은 흙냄새가 먼저 들어왔다\n\n하루가 조용히\n숨을 고르는 시간",
    "다음 페이지의 글귀..."
  ],
  "caption": "인스타 본문 + 해시태그 (2200자 이내)"
}
```

- 이미지는 자동으로 **표지(No.N + 제목) → 글귀 페이지들 → 팔로우 카드** 순서로 만들어집니다. 글귀 페이지는 1~8장(전체 최대 10장).
- 한 줄은 20자 이내, 줄바꿈은 `\n`, 빈 줄은 `\n\n`입니다.
- 팔로우 카드 문구/프로필 소개는 `config.json`에서 바꿉니다.
- 배경 사진을 쓰려면 `assets/background.jpg`, 프로필 사진은 `assets/avatar.jpg`로 올리면 자동 적용됩니다. 없으면 종이 질감과 `la` 글자 아이콘이 쓰입니다.

## 사용법

1. **테스트**: Actions 탭 > `post-instagram` > Run workflow
   - `dry_run` 체크 + `content_file`에 `content/sample.json` → 이미지만 만들어 확인 (Artifacts의 `cards`)
   - `dry_run` 해제 → 실제로 인스타에 올립니다
2. **매일 자동 실행**: `.github/workflows/post-instagram.yml`의 `schedule` 줄 주석(`#`)을 해제합니다. 기본 시간은 한국시간 오후 2시입니다.
3. 오늘 날짜 파일(`content/YYYY-MM-DD.json`)이 없으면 실패 알림 메일이 옵니다 (게시 안 함).

## 참고

- 같은 파일 이름으로는 한 번만 게시됩니다 (`posted/`). 다시 올리려면 해당 기록 파일을 삭제하세요.
- 이미지는 공개 저장소에 올라가므로 누구나 볼 수 있습니다.
- 로컬에서 이미지만 테스트: `CONTENT_FILE=content/sample.json npm run render`

## 콘텐츠 작성 가이드 (주제·말투)

계정 `@la.atelierr` 은 **마인드셋 · 자기최면 · 감성글귀 · 성장일기 · 멘탈관리** 채널입니다. 읽는 사람을 **다독이고 공감**하게 하는 글이 기본입니다.

- 주제 5개를 번갈아 쓰고 한쪽으로 쏠리지 않게 합니다. 새 글을 쓰기 전에 content/ 의 기존 글(제목·주제)을 읽고 겹치지 않게 합니다.
- 구성: 일상의 구체적인 장면에서 시작 → 공감 → 작은 해결·목록(1. 2. 3.) → 한 줄 위로로 마무리. 장당 7~11줄, 4장 안팎, 한 줄 20자 이내.
- 말투: 담백한 구어체 "~다" 체, 1인칭 고백("나는 ~한 줄 알았다")과 "~해도 된다" 식 위로. 비유 남발, 설교, 과장, 오글거리는 표현 금지. 같은 마무리 문구 반복 금지.
- 캡션 해시태그: `#글귀 #감성글귀 #오늘의글귀 #마인드셋 #멘탈관리 #자기계발 #위로 #minilog #slowlife`
- 게시는 매일 저녁이므로 content/ 에는 항상 최소 3주치 날짜 파일이 있어야 합니다.
