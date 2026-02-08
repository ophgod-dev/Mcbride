#!/usr/bin/env python3
"""Generate the 유하엘-format docx template with Jinja2 placeholders for docxtpl."""

from docx import Document
from docx.shared import Pt, Cm, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
import os


def create_template():
    doc = Document()

    # -- Page margins --
    for section in doc.sections:
        section.top_margin = Cm(2)
        section.bottom_margin = Cm(2)
        section.left_margin = Cm(2.5)
        section.right_margin = Cm(2.5)

    style = doc.styles["Normal"]
    font = style.font
    font.name = "맑은 고딕"
    font.size = Pt(10)

    # ===== Title =====
    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = title.add_run("후 유 장 해 진 단 서")
    run.bold = True
    run.font.size = Pt(16)

    doc.add_paragraph()  # spacer

    # ===== Patient Info Table =====
    tbl = doc.add_table(rows=6, cols=4)
    tbl.style = "Table Grid"
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER

    info_rows = [
        ("등록번호", "{{patient_id}}", "성명", "{{name}}"),
        ("성별/나이", "{{sex_age}}", "", ""),
        ("상병명", "{{diagnosis}}", "", ""),
        ("사고일자", "{{injury_date}}", "초진일자", "{{first_visit_date}}"),
        ("향후치료비", "{{future_treatment}}", "", ""),
        ("기왕증 공제", "{{pre_existing}}", "", ""),
    ]
    for i, (k1, v1, k2, v2) in enumerate(info_rows):
        cells = tbl.rows[i].cells
        cells[0].text = k1
        cells[1].text = v1
        if k2:
            cells[2].text = k2
            cells[3].text = v2
        else:
            cells[1].merge(cells[3])

    # Bold headers
    for row in tbl.rows:
        for cell in row.cells:
            for para in cell.paragraphs:
                para.alignment = WD_ALIGN_PARAGRAPH.CENTER
                for run in para.runs:
                    run.font.size = Pt(9)

    doc.add_paragraph()

    # ===== Narrative =====
    doc.add_paragraph("1. 사고 경위 및 치료 경과")
    narr = doc.add_paragraph("{{narrative}}")
    narr.paragraph_format.left_indent = Cm(0.5)

    doc.add_paragraph()

    # ===== Evaluation Section =====
    doc.add_paragraph("2. 후유장해 평가")

    doc.add_paragraph()

    # -- Sub: Visual Acuity --
    doc.add_paragraph("가. 중심시력 (교정시력, 소수시력)")
    va_tbl = doc.add_table(rows=3, cols=3)
    va_tbl.style = "Table Grid"
    va_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    va_tbl.rows[0].cells[0].text = ""
    va_tbl.rows[0].cells[1].text = "소수시력"
    va_tbl.rows[0].cells[2].text = "시력 상실률(%)"
    va_tbl.rows[1].cells[0].text = "우안(OD)"
    va_tbl.rows[1].cells[1].text = "{{right_va_decimal}}"
    va_tbl.rows[1].cells[2].text = "{{right_central_loss_pct}}"
    va_tbl.rows[2].cells[0].text = "좌안(OS)"
    va_tbl.rows[2].cells[1].text = "{{left_va_decimal}}"
    va_tbl.rows[2].cells[2].text = "{{left_central_loss_pct}}"
    for row in va_tbl.rows:
        for cell in row.cells:
            for para in cell.paragraphs:
                para.alignment = WD_ALIGN_PARAGRAPH.CENTER
                for run in para.runs:
                    run.font.size = Pt(9)

    doc.add_paragraph()

    # -- Sub: Visual Field --
    doc.add_paragraph("나. 시야 (자동시야검사 기반)")
    vf_tbl = doc.add_table(rows=3, cols=3)
    vf_tbl.style = "Table Grid"
    vf_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    vf_tbl.rows[0].cells[0].text = ""
    vf_tbl.rows[0].cells[1].text = "VFI(%)"
    vf_tbl.rows[0].cells[2].text = "시야 상실률(%)"
    vf_tbl.rows[1].cells[0].text = "우안(OD)"
    vf_tbl.rows[1].cells[1].text = "{{right_field_vfi}}"
    vf_tbl.rows[1].cells[2].text = "{{right_field_loss_pct}}"
    vf_tbl.rows[2].cells[0].text = "좌안(OS)"
    vf_tbl.rows[2].cells[1].text = "{{left_field_vfi}}"
    vf_tbl.rows[2].cells[2].text = "{{left_field_loss_pct}}"
    for row in vf_tbl.rows:
        for cell in row.cells:
            for para in cell.paragraphs:
                para.alignment = WD_ALIGN_PARAGRAPH.CENTER
                for run in para.runs:
                    run.font.size = Pt(9)

    doc.add_paragraph()

    # -- Sub: Diplopia --
    doc.add_paragraph("다. 복시 / 안구운동 장해")
    dip_tbl = doc.add_table(rows=2, cols=2)
    dip_tbl.style = "Table Grid"
    dip_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    dip_tbl.rows[0].cells[0].text = "복시/안구운동 상실률(%)"
    dip_tbl.rows[0].cells[1].text = "비고"
    dip_tbl.rows[1].cells[0].text = "{{diplopia_loss_pct}}"
    dip_tbl.rows[1].cells[1].text = "{{diplopia_note}}"
    for row in dip_tbl.rows:
        for cell in row.cells:
            for para in cell.paragraphs:
                para.alignment = WD_ALIGN_PARAGRAPH.CENTER
                for run in para.runs:
                    run.font.size = Pt(9)

    doc.add_paragraph()

    # ===== Calculation Summary =====
    doc.add_paragraph("3. 장해율 산정")

    calc_tbl = doc.add_table(rows=8, cols=3)
    calc_tbl.style = "Table Grid"
    calc_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER

    calc_rows = [
        ("항목", "우안(OD)", "좌안(OS)"),
        ("중심시력 상실률(%)", "{{right_central_loss_pct}}", "{{left_central_loss_pct}}"),
        ("시야 상실률(%)", "{{right_field_loss_pct}}", "{{left_field_loss_pct}}"),
        ("복시/안구운동 상실률(%)", "{{right_diplopia_loss_pct}}", "{{left_diplopia_loss_pct}}"),
        ("단안 효율(%)", "{{right_eye_efficiency_pct}}", "{{left_eye_efficiency_pct}}"),
        ("단안 상실률(%)", "{{right_eye_loss_pct}}", "{{left_eye_loss_pct}}"),
        ("두눈시효율(%)", "{{binocular_eff_pct}}", ""),
        ("시각계통 장해도(%)", "{{vision_impairment_pct}}", ""),
    ]
    for i, (c0, c1, c2) in enumerate(calc_rows):
        cells = calc_tbl.rows[i].cells
        cells[0].text = c0
        cells[1].text = c1
        cells[2].text = c2
        if i >= 6:
            cells[1].merge(cells[2])
    for row in calc_tbl.rows:
        for cell in row.cells:
            for para in cell.paragraphs:
                para.alignment = WD_ALIGN_PARAGRAPH.CENTER
                for run in para.runs:
                    run.font.size = Pt(9)

    doc.add_paragraph()

    # Final whole-body loss
    doc.add_paragraph("4. 전신 노동능력 상실율")
    wb_tbl = doc.add_table(rows=2, cols=2)
    wb_tbl.style = "Table Grid"
    wb_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    wb_tbl.rows[0].cells[0].text = "시각계통 장해도(%)"
    wb_tbl.rows[0].cells[1].text = "전신 노동능력 상실율(%)"
    wb_tbl.rows[1].cells[0].text = "{{vision_impairment_pct}}"
    wb_tbl.rows[1].cells[1].text = "{{whole_body_loss_pct}}"
    for row in wb_tbl.rows:
        for cell in row.cells:
            for para in cell.paragraphs:
                para.alignment = WD_ALIGN_PARAGRAPH.CENTER
                for run in para.runs:
                    run.font.size = Pt(9)

    doc.add_paragraph()

    # Combined impairments (optional)
    doc.add_paragraph("5. 기타 장해 병합 (해당 시)")
    doc.add_paragraph("{{combined_note}}")

    doc.add_paragraph()

    # Method notes
    doc.add_paragraph("6. 평가 방법 및 비고")
    doc.add_paragraph("{{method_notes}}")

    doc.add_paragraph()
    doc.add_paragraph()

    # Signature area
    sig = doc.add_paragraph()
    sig.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    sig.add_run("위와 같이 진단합니다.").bold = False
    doc.add_paragraph()
    date_p = doc.add_paragraph()
    date_p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    date_p.add_run("{{eval_date}}")
    doc.add_paragraph()
    hospital = doc.add_paragraph()
    hospital.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    hospital.add_run("{{hospital_name}}")
    doctor = doc.add_paragraph()
    doctor.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    run_doc = doctor.add_run("담당의사: {{doctor_name}}  (인)")
    run_doc.bold = True

    # Save
    out_path = os.path.join(
        os.path.dirname(os.path.abspath(__file__)),
        "templates",
        "yuhael_template.docx",
    )
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    doc.save(out_path)
    print(f"Template saved to: {out_path}")


if __name__ == "__main__":
    create_template()
