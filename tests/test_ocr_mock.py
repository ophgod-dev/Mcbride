"""Smoke tests using mock OCR results (no real images needed)."""

import pytest
from calc_mcbride import evaluate, vfi_to_field_loss


class TestE2ESmokeWithMockOCR:
    """End-to-end smoke test simulating OCR-extracted values."""

    def test_typical_case(self):
        """Simulate a typical case:
        - Right eye: VA 0.3, VFI 60%, diplopia 10%
        - Left eye:  VA 0.8, VFI 90%, diplopia 10%
        """
        # Mock OCR results
        right_vfi = 60.0
        left_vfi = 90.0
        right_field_loss = vfi_to_field_loss(right_vfi)  # 40%
        left_field_loss = vfi_to_field_loss(left_vfi)    # 10%

        assert right_field_loss == 40.0
        assert left_field_loss == 10.0

        result = evaluate(
            right_va=0.3,
            left_va=0.8,
            right_field_loss_pct=right_field_loss,
            left_field_loss_pct=left_field_loss,
            right_diplopia_loss_pct=10.0,
            left_diplopia_loss_pct=10.0,
        )

        # Right: central 35%, field 40%, diplopia 10%
        # eff = 0.65 * 0.60 * 0.90 * 100 = 35.1%
        assert result["right_eye_efficiency_pct"] == 35.1

        # Left: central 3%, field 10%, diplopia 10%
        # eff = 0.97 * 0.90 * 0.90 * 100 = 78.57 → 78.6
        assert result["left_eye_efficiency_pct"] == 78.6

        # Better eye = left (78.6%), worse = right (35.1%)
        assert result["better_eye"] == "left"

        # Binocular: (3*78.6 + 35.1)/4 = (235.8 + 35.1)/4 = 270.9/4 = 67.725 → 67.7
        assert result["binocular_eff_pct"] == 67.7

        # Vision impairment: 100 - 67.7 = 32.3
        assert result["vision_impairment_pct"] == 32.3

        # Whole body: interpolated between 30% (25%) and 35% (30%)
        # (32.3 - 30)/(35 - 30) = 0.46, 25 + 0.46*5 = 27.3
        assert result["whole_body_loss_pct"] == 27.3

    def test_severe_bilateral_loss(self):
        """Both eyes near-blind."""
        result = evaluate(
            right_va=0.02,
            left_va=0.02,
            right_field_loss_pct=80.0,
            left_field_loss_pct=80.0,
            right_diplopia_loss_pct=0.0,
            left_diplopia_loss_pct=0.0,
        )

        # Central loss 90% each
        # eff = 0.10 * 0.20 * 1.0 * 100 = 2.0%
        assert result["right_eye_efficiency_pct"] == 2.0
        assert result["left_eye_efficiency_pct"] == 2.0

        # Binocular: (3*2 + 2)/4 = 8/4 = 2.0%
        assert result["binocular_eff_pct"] == 2.0

        # Vision impairment: 98.0%
        assert result["vision_impairment_pct"] == 98.0

        # >= 90% → 85% whole body
        assert result["whole_body_loss_pct"] == 85.0

    def test_no_impairment(self):
        """Normal vision, no field loss, no diplopia."""
        result = evaluate(1.0, 1.0, 0.0, 0.0, 0.0, 0.0)
        assert result["whole_body_loss_pct"] == 0.0
        assert result["vision_impairment_pct"] == 0.0

    def test_docx_context_completeness(self):
        """Verify evaluate() returns all keys needed for document rendering."""
        from render_doc import build_context

        result = evaluate(0.5, 0.3, 20.0, 30.0, 5.0, 5.0)
        patient_info = {
            "patient_id": "TEST-001",
            "name": "홍길동",
            "sex_age": "남 / 50세",
            "diagnosis": "양안 외상성 시신경 손상",
            "injury_date": "2024-01-01",
            "first_visit_date": "2024-01-02",
            "eval_date": "2024-06-01",
            "narrative": "테스트",
            "hospital_name": "테스트병원",
            "doctor_name": "김테스트",
            "future_treatment": "해당없음",
            "pre_existing": "해당없음",
            "diplopia_loss_pct": 5.0,
            "diplopia_note": "테스트",
            "combined_note": "해당없음",
            "right_field_vfi": 80.0,
            "left_field_vfi": 70.0,
        }
        ctx = build_context(patient_info, result, "테스트 메모")

        # Check essential keys exist
        for key in [
            "patient_id", "name", "right_va_decimal", "left_va_decimal",
            "binocular_eff_pct", "vision_impairment_pct", "whole_body_loss_pct",
            "method_notes",
        ]:
            assert key in ctx, f"Missing context key: {key}"
