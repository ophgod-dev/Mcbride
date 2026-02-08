# 맥브라이드 후유장해진단서 생성기 (유하엘 형식)

McBride 기반 시각계통 후유장해진단서를 자동 계산하고 Word(.docx) 문서로 다운로드할 수 있는 공개 웹 애플리케이션입니다.

## 주요 기능

- **시력 상실률 자동 계산**: 소수시력 입력 → 맥브라이드 별표4 기반 시력 상실률 산출
- **자동시야검사 OCR**: Humphrey 시야검사 이미지 업로드 → VFI 자동 추출 → 시야 상실률 계산
- **복시 차트 분석**: 복시 차트 이미지의 빨간 펜 표시 영역 자동 분석 → 복시 상실률 추정
- **전체 파이프라인**: 단안 효율 → 두눈시효율 → 시각장해도 → 전신 노동능력 상실율 (별표5)
- **문서 출력**: 유하엘 형식 Word(.docx) 문서 자동 생성 및 다운로드
- **개인정보 보호**: 업로드 파일 및 데이터는 서버에 저장하지 않음 (메모리 처리 후 즉시 폐기)

## 파일 구조

```
├── app.py                     # Streamlit UI (메인 앱)
├── calc_mcbride.py           # 계산 로직 (시력/시야/복시/별표5 매핑)
├── ocr_field.py              # 시야검사 이미지 OCR (VFI/MD/PSD 추출)
├── ocr_diplopia.py           # 복시 차트 이미지 분석 (빨간 펜 영역 탐지)
├── render_doc.py             # docx 템플릿 렌더링
├── create_template.py        # 템플릿 .docx 생성 스크립트
├── templates/
│   └── yuhael_template.docx  # 유하엘 형식 Word 템플릿
├── tests/
│   ├── test_calc_mcbride.py  # 계산 모듈 단위 테스트
│   └── test_ocr_mock.py      # 모의 OCR 결과 E2E 스모크 테스트
├── requirements.txt          # Python 의존성
├── packages.txt              # Streamlit Cloud 시스템 패키지
├── Dockerfile                # Docker 배포용
├── .streamlit/
│   └── config.toml           # Streamlit 설정
└── README.md
```

## 계산 로직 요약

1. **단안 효율(%)** = (100 - 시력상실%) / 100 × (100 - 시야상실%) / 100 × (100 - 복시상실%) / 100 × 100
2. **두눈시효율(%)** = (3 × 좋은눈 효율 + 나쁜눈 효율) / 4
3. **시각계통 장해도(%)** = 100 - 두눈시효율
4. **전신 노동능력 상실율(%)** = 맥브라이드 별표5 매핑 (시각장해 90~100% → 전신 85%)
5. **병합**: A + (100 - A) × B / 100

## 로컬 실행

### 사전 요구사항

- Python 3.9+
- Tesseract OCR (시야/복시 이미지 분석 사용 시)

### 설치

```bash
# Tesseract 설치 (Ubuntu/Debian)
sudo apt-get install tesseract-ocr tesseract-ocr-eng

# macOS
brew install tesseract

# Python 패키지 설치
pip install -r requirements.txt
```

### 실행

```bash
streamlit run app.py
```

브라우저에서 `http://localhost:8501`로 접속합니다.

### 테스트

```bash
pytest tests/ -v
```

## Streamlit Community Cloud 배포

1. 이 저장소를 GitHub에 public repo로 push합니다.

2. [Streamlit Community Cloud](https://share.streamlit.io/)에 로그인합니다.

3. "New app" → 저장소/브랜치/파일(`app.py`)을 선택합니다.

4. `packages.txt`가 루트에 있으므로, Streamlit Cloud가 자동으로 시스템 패키지(tesseract-ocr 등)를 설치합니다.

5. Deploy를 클릭하면 공개 URL이 생성됩니다.

> **참고**: `packages.txt`에 `tesseract-ocr`, `tesseract-ocr-eng`, `libgl1-mesa-glx`가 포함되어 있어 OCR 기능이 Streamlit Cloud에서도 동작합니다.

## Docker 배포

```bash
# 이미지 빌드
docker build -t mcbride-eval .

# 컨테이너 실행
docker run -p 8501:8501 mcbride-eval
```

### Render / Fly.io 배포

- **Render**: New Web Service → Docker → 이 저장소 연결 → Port 8501
- **Fly.io**: `fly launch` → Dockerfile 감지 → `fly deploy`

## 시야 효율 산정 방식

시야 효율은 자동시야검사(Humphrey) 결과의 **VFI(Visual Field Index)**를 기반으로 산정합니다:

- 시야 효율 = VFI (%)
- 시야 상실률 = 100 - VFI (%)

VFI가 OCR로 추출되지 않을 경우 수동 입력으로 대체합니다.

## 복시 차트 분석

- 빨간 펜으로 표시된 복시 영역을 HSV 색상 필터링으로 감지합니다.
- 감지된 면적 비율을 매핑 규칙(rule_v1, rule_v2)에 따라 복시 상실률로 변환합니다.
- 자동 산출값은 참고용이며, 사용자(의사)가 최종 확인 및 수정할 수 있습니다.

## 면책 조항

본 도구는 맥브라이드 장해평가 방식을 기반으로 한 **보조 계산 도구**입니다. 최종 장해 판정은 반드시 전문 의료진의 판단에 따라야 합니다. 개인정보 및 업로드 파일은 서버에 저장되지 않습니다.
