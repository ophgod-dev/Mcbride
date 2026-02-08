"""
McBride-based Disability Evaluation Document Generator (유하엘 형식)

Streamlit web application for generating disability evaluation documents
based on McBride's disability assessment methodology.

Privacy: No files or personal data are stored on the server.
All uploads are processed in memory and discarded immediately.
"""

from __future__ import annotations

import io
from datetime import date, datetime

import streamlit as st

from calc_mcbride import (
    va_to_central_loss,
    vfi_to_field_loss,
    monocular_efficiency,
    monocular_loss,
    binocular_efficiency,
    vision_impairment,
    table5_whole_body_loss,
    combine_impairments,
    evaluate,
    _round1,
)
from render_doc import render_docx, build_context

# Conditional imports for OCR modules (may not be available in all envs)
try:
    from ocr_field import extract_field_data
    _OCR_FIELD_AVAILABLE = True
except ImportError:
    _OCR_FIELD_AVAILABLE = False

try:
    from ocr_diplopia import analyse_diplopia_chart, available_rules
    _OCR_DIPLOPIA_AVAILABLE = True
except ImportError:
    _OCR_DIPLOPIA_AVAILABLE = False


# ---------------------------------------------------------------------------
# Page config
# ---------------------------------------------------------------------------

st.set_page_config(
    page_title="맥브라이드 후유장해진단서 생성기",
    page_icon="📋",
    layout="wide",
)

st.title("맥브라이드 후유장해진단서 생성기 (유하엘 형식)")
st.caption(
    "McBride 기반 시각계통 후유장해진단서를 자동 계산하고 "
    "Word(.docx) 문서로 다운로드할 수 있습니다."
)
st.markdown("---")

# Privacy notice
st.info(
    "**개인정보 보호 안내**: 업로드된 이미지 및 입력 데이터는 서버에 저장되지 않습니다. "
    "모든 처리는 메모리에서 수행되며 즉시 폐기됩니다.",
    icon="🔒",
)


# ---------------------------------------------------------------------------
# Sidebar – Patient info
# ---------------------------------------------------------------------------

with st.sidebar:
    st.header("환자 정보")
    patient_id = st.text_input("등록번호", value="", placeholder="예: 2024-12345")
    name = st.text_input("성명", value="", placeholder="홍길동")
    sex = st.selectbox("성별", ["남", "여"])
    age = st.number_input("나이", min_value=0, max_value=150, value=50)
    sex_age = f"{sex} / {age}세"
    diagnosis = st.text_area("상병명", height=80, placeholder="예: 양안 외상성 시신경 손상")
    injury_date = st.date_input("사고일자", value=date.today())
    first_visit_date = st.date_input("초진일자", value=date.today())
    eval_date = st.date_input("평가일자", value=date.today())
    hospital_name = st.text_input("병원명", placeholder="OO대학교병원")
    doctor_name = st.text_input("담당의사", placeholder="김OO")
    future_treatment = st.text_input("향후치료비", value="해당없음")
    pre_existing = st.text_input("기왕증 공제", value="해당없음")

    st.markdown("---")
    st.header("사고 경위 및 치료 경과")
    narrative = st.text_area(
        "서술",
        height=150,
        placeholder="사고 경위, 진단, 수술, 치료 경과 등을 기술하세요.",
    )


# ---------------------------------------------------------------------------
# Main area – tabs
# ---------------------------------------------------------------------------

tab_va, tab_field, tab_diplopia, tab_result, tab_doc = st.tabs(
    ["1. 시력 입력", "2. 시야검사", "3. 복시차트", "4. 계산결과", "5. 문서출력"]
)


# ===== Tab 1: Visual Acuity =====
with tab_va:
    st.subheader("중심시력 입력 (교정시력, 소수시력)")
    col1, col2 = st.columns(2)
    with col1:
        right_va = st.number_input(
            "우안(OD) 소수시력",
            min_value=0.0,
            max_value=2.0,
            value=0.5,
            step=0.01,
            format="%.2f",
            key="right_va",
        )
        r_loss = va_to_central_loss(right_va)
        st.metric("우안 시력 상실률", f"{r_loss}%")

    with col2:
        left_va = st.number_input(
            "좌안(OS) 소수시력",
            min_value=0.0,
            max_value=2.0,
            value=0.5,
            step=0.01,
            format="%.2f",
            key="left_va",
        )
        l_loss = va_to_central_loss(left_va)
        st.metric("좌안 시력 상실률", f"{l_loss}%")


# ===== Tab 2: Visual Field =====
with tab_field:
    st.subheader("자동시야검사 (Humphrey)")

    field_method = st.radio(
        "시야 데이터 입력 방식",
        ["이미지 업로드 (OCR 자동 추출)", "수동 입력"],
        key="field_method",
    )

    col_r, col_l = st.columns(2)

    # Defaults
    if "right_vfi" not in st.session_state:
        st.session_state["right_vfi"] = 100.0
    if "left_vfi" not in st.session_state:
        st.session_state["left_vfi"] = 100.0

    if field_method == "이미지 업로드 (OCR 자동 추출)":
        if not _OCR_FIELD_AVAILABLE:
            st.warning(
                "OCR 모듈이 사용 불가합니다(pytesseract 미설치). 수동 입력을 이용하세요."
            )

        with col_r:
            st.markdown("**우안(OD) 시야검사**")
            r_field_img = st.file_uploader(
                "우안 시야검사 이미지", type=["png", "jpg", "jpeg", "bmp", "tiff"],
                key="r_field_img",
            )
            if r_field_img is not None and _OCR_FIELD_AVAILABLE:
                img_bytes = r_field_img.read()
                with st.spinner("우안 시야 이미지 분석 중..."):
                    result = extract_field_data(img_bytes)
                if result.vfi is not None:
                    st.success(f"VFI 추출 성공: {result.vfi}% (신뢰도: {result.confidence:.0%})")
                    st.session_state["right_vfi"] = result.vfi
                else:
                    st.warning("VFI를 자동 추출하지 못했습니다. 아래에서 수동 입력하세요.")
                    for w in result.warnings:
                        st.caption(w)
                if result.md is not None:
                    st.caption(f"MD: {result.md} dB")
                if result.psd is not None:
                    st.caption(f"PSD: {result.psd} dB")
                # Cleanup
                del img_bytes

            right_vfi = st.number_input(
                "우안 VFI(%)", 0.0, 100.0,
                value=st.session_state["right_vfi"],
                step=1.0, format="%.1f",
                key="right_vfi_input",
            )

        with col_l:
            st.markdown("**좌안(OS) 시야검사**")
            l_field_img = st.file_uploader(
                "좌안 시야검사 이미지", type=["png", "jpg", "jpeg", "bmp", "tiff"],
                key="l_field_img",
            )
            if l_field_img is not None and _OCR_FIELD_AVAILABLE:
                img_bytes = l_field_img.read()
                with st.spinner("좌안 시야 이미지 분석 중..."):
                    result = extract_field_data(img_bytes)
                if result.vfi is not None:
                    st.success(f"VFI 추출 성공: {result.vfi}% (신뢰도: {result.confidence:.0%})")
                    st.session_state["left_vfi"] = result.vfi
                else:
                    st.warning("VFI를 자동 추출하지 못했습니다. 아래에서 수동 입력하세요.")
                    for w in result.warnings:
                        st.caption(w)
                if result.md is not None:
                    st.caption(f"MD: {result.md} dB")
                if result.psd is not None:
                    st.caption(f"PSD: {result.psd} dB")
                del img_bytes

            left_vfi = st.number_input(
                "좌안 VFI(%)", 0.0, 100.0,
                value=st.session_state["left_vfi"],
                step=1.0, format="%.1f",
                key="left_vfi_input",
            )

    else:  # manual
        with col_r:
            right_vfi = st.number_input(
                "우안 VFI(%)", 0.0, 100.0, value=100.0,
                step=1.0, format="%.1f",
                key="right_vfi_manual",
            )
        with col_l:
            left_vfi = st.number_input(
                "좌안 VFI(%)", 0.0, 100.0, value=100.0,
                step=1.0, format="%.1f",
                key="left_vfi_manual",
            )

    right_field_loss = vfi_to_field_loss(right_vfi)
    left_field_loss = vfi_to_field_loss(left_vfi)

    st.markdown("---")
    c1, c2 = st.columns(2)
    c1.metric("우안 시야 상실률", f"{right_field_loss}%")
    c2.metric("좌안 시야 상실률", f"{left_field_loss}%")

    field_note = st.selectbox(
        "시야 효율 산정 방식",
        ["VFI 기반 (자동시야검사)", "수동 입력"],
        key="field_note_select",
    )


# ===== Tab 3: Diplopia =====
with tab_diplopia:
    st.subheader("복시 / 안구운동 장해")

    diplopia_method = st.radio(
        "복시 데이터 입력 방식",
        ["이미지 업로드 (자동 분석)", "수동 입력"],
        key="diplopia_method",
    )

    if "diplopia_loss" not in st.session_state:
        st.session_state["diplopia_loss"] = 0.0

    if diplopia_method == "이미지 업로드 (자동 분석)":
        if not _OCR_DIPLOPIA_AVAILABLE:
            st.warning("복시 분석 모듈이 사용 불가합니다. 수동 입력을 이용하세요.")

        rule_options = available_rules() if _OCR_DIPLOPIA_AVAILABLE else ["rule_v1"]
        selected_rule = st.selectbox(
            "매핑 규칙 버전", rule_options, key="diplopia_rule"
        )

        dip_img = st.file_uploader(
            "복시 차트 이미지", type=["png", "jpg", "jpeg", "bmp", "tiff"],
            key="dip_img",
        )
        if dip_img is not None and _OCR_DIPLOPIA_AVAILABLE:
            img_bytes = dip_img.read()
            with st.spinner("복시 차트 분석 중..."):
                dip_result = analyse_diplopia_chart(img_bytes, rule_version=selected_rule)

            st.write(f"빨간색 면적 비율: {dip_result.red_area_ratio:.2%}")
            st.write(f"추정 복시 상실률: {dip_result.estimated_loss_pct}%")
            st.write(f"신뢰도: {dip_result.confidence:.0%}")
            for w in dip_result.warnings:
                st.caption(w)
            st.session_state["diplopia_loss"] = dip_result.estimated_loss_pct
            del img_bytes

        diplopia_loss_pct = st.number_input(
            "복시/안구운동 상실률 (%)",
            0.0, 100.0,
            value=st.session_state["diplopia_loss"],
            step=1.0, format="%.1f",
            key="diplopia_loss_img",
            help="자동 분석 결과를 확인하고, 필요하면 수정하세요.",
        )

    else:
        diplopia_loss_pct = st.number_input(
            "복시/안구운동 상실률 (%)",
            0.0, 100.0, value=0.0,
            step=1.0, format="%.1f",
            key="diplopia_loss_manual",
        )

    st.info(
        "복시 상실률은 좌/우안 동일한 값을 적용합니다 "
        "(복시는 양안 기능이므로)."
    )
    diplopia_note = st.text_input(
        "복시 비고", value="", placeholder="예: Hess 차트 기반",
        key="diplopia_note_input",
    )


# ===== Tab 4: Calculation Results =====
with tab_result:
    st.subheader("장해율 계산 결과")

    # Run full evaluation
    eval_res = evaluate(
        right_va=right_va,
        left_va=left_va,
        right_field_loss_pct=right_field_loss,
        left_field_loss_pct=left_field_loss,
        right_diplopia_loss_pct=diplopia_loss_pct,
        left_diplopia_loss_pct=diplopia_loss_pct,
    )

    # Display
    col_a, col_b = st.columns(2)

    with col_a:
        st.markdown("##### 우안 (OD)")
        st.write(f"- 소수시력: {eval_res['right_va_decimal']}")
        st.write(f"- 시력 상실률: {eval_res['right_central_loss_pct']}%")
        st.write(f"- 시야 상실률: {eval_res['right_field_loss_pct']}%")
        st.write(f"- 복시 상실률: {eval_res['right_diplopia_loss_pct']}%")
        st.write(f"- **단안 효율: {eval_res['right_eye_efficiency_pct']}%**")
        st.write(f"- **단안 상실률: {eval_res['right_eye_loss_pct']}%**")

    with col_b:
        st.markdown("##### 좌안 (OS)")
        st.write(f"- 소수시력: {eval_res['left_va_decimal']}")
        st.write(f"- 시력 상실률: {eval_res['left_central_loss_pct']}%")
        st.write(f"- 시야 상실률: {eval_res['left_field_loss_pct']}%")
        st.write(f"- 복시 상실률: {eval_res['left_diplopia_loss_pct']}%")
        st.write(f"- **단안 효율: {eval_res['left_eye_efficiency_pct']}%**")
        st.write(f"- **단안 상실률: {eval_res['left_eye_loss_pct']}%**")

    st.markdown("---")

    st.markdown("##### 양안 종합")
    c1, c2, c3 = st.columns(3)
    c1.metric("두눈시효율", f"{eval_res['binocular_eff_pct']}%")
    c2.metric("시각계통 장해도", f"{eval_res['vision_impairment_pct']}%")
    c3.metric("전신 노동능력 상실율", f"{eval_res['whole_body_loss_pct']}%")

    # Optional: combine with other impairments
    st.markdown("---")
    st.markdown("##### 병합 장해 (선택사항)")
    other_imp_input = st.text_input(
        "기타 장해율 (쉼표로 구분, %)",
        value="",
        placeholder="예: 10, 5",
        key="other_imp",
    )
    combined_result = eval_res["whole_body_loss_pct"]
    combined_note = "해당없음"
    if other_imp_input.strip():
        try:
            others = [float(x.strip()) for x in other_imp_input.split(",") if x.strip()]
            combined_result = eval_res["whole_body_loss_pct"]
            for o in others:
                combined_result = _round1(
                    combine_impairments(combined_result, o)
                )
            combined_note = (
                f"시각 {eval_res['whole_body_loss_pct']}% + "
                f"기타 {other_imp_input.strip()}% 병합 = {combined_result}%"
            )
            st.metric("병합 후 전신 노동능력 상실율", f"{combined_result}%")
        except ValueError:
            st.error("숫자를 쉼표로 구분하여 입력하세요.")

    # Calculation formula detail (expandable)
    with st.expander("계산 공식 상세"):
        st.markdown(f"""
**단안 효율(%)** = (100 - 시력상실%) / 100 × (100 - 시야상실%) / 100 × (100 - 복시상실%) / 100 × 100

- 우안 효율 = (100 - {eval_res['right_central_loss_pct']}) / 100 × (100 - {eval_res['right_field_loss_pct']}) / 100 × (100 - {eval_res['right_diplopia_loss_pct']}) / 100 × 100 = **{eval_res['right_eye_efficiency_pct']}%**
- 좌안 효율 = (100 - {eval_res['left_central_loss_pct']}) / 100 × (100 - {eval_res['left_field_loss_pct']}) / 100 × (100 - {eval_res['left_diplopia_loss_pct']}) / 100 × 100 = **{eval_res['left_eye_efficiency_pct']}%**

**두눈시효율(%)** = (3 × 좋은눈 효율 + 나쁜눈 효율) / 4 = **{eval_res['binocular_eff_pct']}%**

**시각계통 장해도(%)** = 100 - 두눈시효율 = **{eval_res['vision_impairment_pct']}%**

**전신 노동능력 상실율(%)** = 맥브라이드 별표5 매핑 → **{eval_res['whole_body_loss_pct']}%**
        """)


# ===== Tab 5: Document Output =====
with tab_doc:
    st.subheader("문서 출력 (.docx)")

    # Build method notes
    method_parts = []
    if field_note == "VFI 기반 (자동시야검사)":
        method_parts.append("시야효율은 자동시야 VFI 기반으로 산정")
    else:
        method_parts.append("시야효율은 수동 입력 값으로 산정")
    if diplopia_loss_pct > 0:
        method_parts.append(f"복시/안구운동 상실률 {diplopia_loss_pct}% 적용")
    method_notes = ". ".join(method_parts) + "."

    # Prepare context
    patient_info = {
        "patient_id": patient_id or "-",
        "name": name or "-",
        "sex_age": sex_age,
        "diagnosis": diagnosis or "-",
        "injury_date": injury_date.strftime("%Y-%m-%d"),
        "first_visit_date": first_visit_date.strftime("%Y-%m-%d"),
        "eval_date": eval_date.strftime("%Y-%m-%d"),
        "narrative": narrative or "-",
        "hospital_name": hospital_name or "-",
        "doctor_name": doctor_name or "-",
        "future_treatment": future_treatment or "해당없음",
        "pre_existing": pre_existing or "해당없음",
        "diplopia_loss_pct": diplopia_loss_pct,
        "diplopia_note": diplopia_note or "-",
        "combined_note": combined_note,
        "right_field_vfi": right_vfi,
        "left_field_vfi": left_vfi,
    }

    ctx = build_context(patient_info, eval_res, method_notes)

    # Preview
    with st.expander("문서 미리보기 (주요 항목)"):
        st.json(ctx)

    if st.button("Word 문서 생성 (.docx)", type="primary"):
        try:
            docx_bytes = render_docx(ctx)
            filename = f"후유장해진단서_{name or 'document'}_{eval_date.strftime('%Y%m%d')}.docx"
            st.download_button(
                label="다운로드",
                data=docx_bytes,
                file_name=filename,
                mime="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
            st.success("문서가 생성되었습니다. 위 버튼을 클릭하여 다운로드하세요.")
        except Exception as exc:
            st.error(f"문서 생성 실패: {exc}")


# ---------------------------------------------------------------------------
# Footer
# ---------------------------------------------------------------------------
st.markdown("---")
st.caption(
    "본 도구는 맥브라이드 장해평가 방식을 기반으로 한 보조 계산 도구입니다. "
    "최종 장해 판정은 반드시 전문 의료진의 판단에 따라야 합니다."
)
st.caption("개인정보 및 업로드 파일은 서버에 저장되지 않습니다.")
