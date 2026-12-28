# AI 윤리 재판소

인공지능을 피고로 세우고 찬성·반대 변호인단이 토론하는 중학교 정보 수업용 웹앱이에요.

- 접속: https://jyc0333-cloud.github.io/ai-court/ (학생과 선생님 모두 같은 주소)
- `cases.js`: 사건, 증거품, 쟁점 (여기만 고치면 사건을 더할 수 있어요)
- `app.js`: 칠판과 학생 화면, `sprites.js`: 도트 그림, `net.js`: 실시간 연결
- `rules.json`: Firebase 실시간 데이터베이스 권한 규칙 사본

학생 이름과 기록은 이 저장소가 아니라 Firebase에만 저장돼요. 재판에 입장한 학생은 칠판이 열려 있는 동안에만 볼 수 있고, 전체 기록은 재판을 연 선생님만 볼 수 있어요.

글꼴: Galmuri (SIL Open Font License)
