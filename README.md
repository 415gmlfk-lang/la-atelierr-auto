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
  "caption": "인스타 본문 + 해시태그 (2200자 이내)",
  "slides": [
    { "heading": "표지 제목 (28자 이내)", "body": "부제 (150자 이내)" },
    { "heading": "본문 카드 제목", "body": "내용" },
    { "heading": "마지막 카드 제목", "body": "마무리 문구" }
  ]
}
```

- 슬라이드는 **2~10장**. 첫 장은 표지, 마지막 장은 마무리 디자인이 자동 적용됩니다.
- 한도를 넘으면 게시 전에 실패하고 이유가 로그에 나옵니다.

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
