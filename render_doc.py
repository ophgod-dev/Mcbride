"""
Document rendering module – generates 유하엘-format Word (.docx) documents
from evaluation results using docxtpl.

Privacy: all processing is in-memory; no files are written to disk.
"""

from __future__ import annotations

import io
import os
from typing import Any, Dict

from docxtpl import DocxTemplate


_TEMPLATE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "templates")
_DEFAULT_TEMPLATE = os.path.join(_TEMPLATE_DIR, "yuhael_template.docx")


def render_docx(
    context: Dict[str, Any],
    template_path: str | None = None,
) -> bytes:
    """Render a 유하엘-format disability evaluation document.

    Parameters
    ----------
    context : dict with all template variables (see list below).
    template_path : optional override for the .docx template file.

    Required context keys
    ---------------------
    patient_id, name, sex_age, diagnosis,
    injury_date, first_visit_date, narrative,
    right_va_decimal, left_va_decimal,
    right_central_loss_pct, left_central_loss_pct,
    right_field_loss_pct, left_field_loss_pct,
    right_diplopia_loss_pct, left_diplopia_loss_pct,
    right_eye_efficiency_pct, left_eye_efficiency_pct,
    right_eye_loss_pct, left_eye_loss_pct,
    binocular_eff_pct, vision_impairment_pct,
    whole_body_loss_pct,
    method_notes

    Returns
    -------
    bytes – the rendered .docx file content.
    """
    tpl_path = template_path or _DEFAULT_TEMPLATE
    doc = DocxTemplate(tpl_path)
    doc.render(context)

    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)
    return buf.read()


def build_context(
    patient_info: Dict[str, str],
    eval_result: Dict[str, Any],
    method_notes: str = "",
) -> Dict[str, Any]:
    """Merge patient information and evaluation results into a template context.

    Parameters
    ----------
    patient_info : dict with keys like patient_id, name, sex_age, diagnosis,
                   injury_date, first_visit_date, narrative.
    eval_result  : dict returned by calc_mcbride.evaluate().
    method_notes : free-text note on the method used (e.g. "시야효율은
                   자동시야 VFI 기반으로 산정").

    Returns
    -------
    Merged dict ready to pass to render_docx().
    """
    ctx: Dict[str, Any] = {}
    ctx.update(patient_info)
    ctx.update(eval_result)
    ctx["method_notes"] = method_notes
    return ctx
