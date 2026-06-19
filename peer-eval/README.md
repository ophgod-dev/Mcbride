# 안과 전공의 동료평가 시스템 (Resident Peer Evaluation)

미국 수련평가(360-degree evaluation) 수준의 **익명성**을 유지하면서, 관리자는
미응답자를 추적할 수 있는 안과 전공의 동료평가 웹 시스템입니다.

> 핵심 원칙: **관리자는 "누가 완료/미완료했는지"는 알 수 있지만, "누가 누구에게
> 어떤 점수를 주었는지"는 절대 알 수 없습니다.**

---

## 익명성 설계 (가장 중요)

데이터를 두 영역으로 **물리적으로 분리**합니다. 두 테이블은 서로 조인할 수 있는
어떤 키도 공유하지 않습니다.

| 신원(Identity) 영역 — `Evaluator` | 응답(Response) 영역 — `Response` |
| --- | --- |
| 이름, 이메일, 역할 | `raterCode` (예: `RATER-A9F2`) |
| 완료 여부, 완료 시각 | 평가 대상 전공의, q1~q8, 제출 시각 |
| 초대 토큰 **해시** | — |

- **점수는 신원과 연결되지 않습니다.** `raterCode`는 **최종 제출 시점에 새로
  생성**되는 난수 코드이며, 어떤 평가자(`evaluatorId`)에도 저장되지 않습니다.
  제출이 끝나면 점수에서 사람으로 되돌아가는 경로가 데이터 모델에 존재하지 않습니다.
- **임시저장(Draft)** 은 신원과 연결된 채 별도 테이블에 저장되어 "이어서 작성"을
  지원하지만, **최종 제출 시 트랜잭션 내에서 삭제**됩니다. 따라서 제출 이후에는
  신원과 연결된 점수가 남지 않습니다.
- `Response`에는 이름·이메일·evaluatorId·**IP·User-Agent를 저장하지 않습니다.**
- 역할(교수/전임의/전공의)별로 점수를 분리해 볼 수 없습니다(응답에 역할이 없음).
- 회차마다 `raterCode`가 새로 생성되어, 동일인이라도 회차 간 연결이 불가능합니다.

### 최소 응답자 수 보호
완료 응답 수가 회차별 `minResponses`(기본 5) 미만이면 결과/다운로드가 모두
차단되고 "익명성 보호를 위해 결과를 표시하지 않습니다." 가 표시됩니다.

---

## 기술 스택
- **Next.js 15** (App Router) · **TypeScript** · **Tailwind CSS v4** · shadcn 스타일 컴포넌트
- **API**: Next.js Route Handlers
- **DB**: PostgreSQL · **ORM**: Prisma
- **Excel**: ExcelJS · **세션 서명**: jose(JWT)
- **배포**: Vercel / **DB·스토리지**: Supabase 호환

### 관리자 인증에 대한 참고
요구사항의 Supabase Auth는 외부 프로젝트 자격 증명이 필요하므로, 본 MVP는
**자체 완결형 관리자 인증**(환경변수 자격 증명 + HttpOnly·SameSite=strict 서명 쿠키)을
기본 제공합니다. RBAC상 관리자(Chair) 단일 역할이며, Supabase Auth로의 교체는
`src/lib/auth.ts`와 `src/middleware.ts`만 수정하면 됩니다.

---

## 로컬 실행

```bash
cd peer-eval
cp .env.example .env        # 값 채우기 (아래 참고)
npm install
npm run db:push             # 스키마를 DB에 반영
npm run db:seed             # (선택) 데모 회차 + 초대 링크 생성
npm run dev                 # http://localhost:3000
```

### 환경 변수(.env)
| 변수 | 설명 |
| --- | --- |
| `DATABASE_URL` | PostgreSQL 연결 문자열 |
| `ADMIN_EMAIL` | 관리자 로그인 이메일 |
| `ADMIN_PASSWORD` | 관리자 비밀번호(개발용). 운영 시 `ADMIN_PASSWORD_HASH`(sha256 hex) 권장 |
| `SESSION_SECRET` | 세션 JWT 서명 비밀키(32자 이상 랜덤) — `openssl rand -base64 48` |
| `NEXT_PUBLIC_APP_URL` | 초대 링크 생성 시 사용할 베이스 URL |

비밀번호 해시 생성:
```bash
node -e "console.log(require('crypto').createHash('sha256').update('your-password').digest('hex'))"
```

---

## 사용 흐름
1. `/login` 에서 관리자 로그인
2. 회차 생성 → **평가자/전공의 등록**(개별 입력 또는 CSV 업로드)
3. **초대 링크 생성** → CSV 다운로드 후 각 평가자에게 개별 전달
4. 설정 탭에서 **평가 시작**(ACTIVE)
5. 평가자는 `/evaluate/<token>` 에서 작성 → 자동 임시저장 → **최종 제출**
6. 관리자는 **진행 현황**(완료/미완료/진행률)과 **결과**(통계·분포·익명 원자료) 조회
7. **CSV / Excel 다운로드** (최소 응답자 수 충족 시)

### CSV 형식
- 평가자: `이름,이메일,역할` (헤더 자동 인식, 한글 헤더 지원)
- 전공의: `이름` (한 줄에 한 명)

---

## 보안 요약
- 초대 토큰은 암호학적 난수로 생성하고 **해시(SHA-256)만 저장** — 원문 미저장
- 평가/관리 화면 및 API에 `Cache-Control: no-store`
- CSRF: SameSite=strict 쿠키 + 변경 요청의 Origin/Referer 동일 출처 검증
- XSS: React 자동 이스케이프 / SQLi: Prisma 파라미터화
- Rate Limiting(로그인·초안·제출 등), RBAC(관리자 단일 역할), 보안 헤더(HSTS 등)
- 최종 제출은 트랜잭션으로 1회만 반영(중복 제출 방지), 제출 후 링크 재사용 차단

## 금지(미구현) 기능
익명성 훼손 우려가 있는 다음 기능은 의도적으로 제공하지 않습니다: 역할별 결과
보기, 평가 시각 기준 정렬, 평가자 검색, 평가자별 다운로드.
