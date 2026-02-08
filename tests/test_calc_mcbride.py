"""Unit tests for calc_mcbride module."""

import pytest
from calc_mcbride import (
    _round1,
    va_to_central_loss,
    vfi_to_field_loss,
    monocular_efficiency,
    monocular_loss,
    binocular_efficiency,
    vision_impairment,
    table5_whole_body_loss,
    combine_impairments,
    combine_multiple,
    evaluate,
)


# ---------------------------------------------------------------------------
# _round1 (half-up rounding to 1 decimal)
# ---------------------------------------------------------------------------

class TestRound1:
    def test_basic(self):
        assert _round1(1.24) == 1.2
        assert _round1(1.25) == 1.3  # half-up
        assert _round1(1.26) == 1.3

    def test_whole_number(self):
        assert _round1(5.0) == 5.0
        assert _round1(0.0) == 0.0

    def test_negative(self):
        # negative numbers: math.floor(x*10+0.5)/10
        assert _round1(-0.1) == -0.1

    def test_large(self):
        assert _round1(99.95) == 100.0
        assert _round1(99.94) == 99.9


# ---------------------------------------------------------------------------
# va_to_central_loss
# ---------------------------------------------------------------------------

class TestVAToCentralLoss:
    def test_perfect_vision(self):
        assert va_to_central_loss(1.0) == 0.0

    def test_no_vision(self):
        assert va_to_central_loss(0.0) == 100.0

    def test_table_values(self):
        assert va_to_central_loss(0.5) == 15.0
        assert va_to_central_loss(0.1) == 65.0
        assert va_to_central_loss(0.2) == 50.0

    def test_interpolation(self):
        # Between 0.5 (15%) and 0.4 (25%)
        loss = va_to_central_loss(0.45)
        assert 15.0 < loss < 25.0

    def test_above_1(self):
        assert va_to_central_loss(1.5) == 0.0

    def test_below_0(self):
        assert va_to_central_loss(-0.1) == 100.0


# ---------------------------------------------------------------------------
# vfi_to_field_loss
# ---------------------------------------------------------------------------

class TestVFIToFieldLoss:
    def test_full_field(self):
        assert vfi_to_field_loss(100.0) == 0.0

    def test_no_field(self):
        assert vfi_to_field_loss(0.0) == 100.0

    def test_partial(self):
        assert vfi_to_field_loss(70.0) == 30.0

    def test_clamping(self):
        assert vfi_to_field_loss(110.0) == 0.0
        assert vfi_to_field_loss(-10.0) == 100.0


# ---------------------------------------------------------------------------
# monocular_efficiency
# ---------------------------------------------------------------------------

class TestMonocularEfficiency:
    def test_no_loss(self):
        eff = monocular_efficiency(0.0, 0.0, 0.0)
        assert eff == 100.0

    def test_total_central_loss(self):
        eff = monocular_efficiency(100.0, 0.0, 0.0)
        assert eff == 0.0

    def test_combined(self):
        # (100-15)/100 * (100-30)/100 * (100-10)/100 * 100
        # = 0.85 * 0.70 * 0.90 * 100 = 53.55 → 53.6
        eff = monocular_efficiency(15.0, 30.0, 10.0)
        assert eff == 53.6

    def test_all_50(self):
        # 0.5 * 0.5 * 0.5 * 100 = 12.5
        eff = monocular_efficiency(50.0, 50.0, 50.0)
        assert eff == 12.5


# ---------------------------------------------------------------------------
# monocular_loss
# ---------------------------------------------------------------------------

class TestMonocularLoss:
    def test_full_efficiency(self):
        assert monocular_loss(100.0) == 0.0

    def test_no_efficiency(self):
        assert monocular_loss(0.0) == 100.0

    def test_partial(self):
        assert monocular_loss(53.6) == 46.4


# ---------------------------------------------------------------------------
# binocular_efficiency
# ---------------------------------------------------------------------------

class TestBinocularEfficiency:
    def test_equal_eyes(self):
        eff = binocular_efficiency(80.0, 80.0)
        assert eff == 80.0

    def test_different_eyes(self):
        # (3*80 + 40)/4 = 280/4 = 70.0
        eff = binocular_efficiency(80.0, 40.0)
        assert eff == 70.0

    def test_one_blind(self):
        # (3*100 + 0)/4 = 75.0
        eff = binocular_efficiency(100.0, 0.0)
        assert eff == 75.0


# ---------------------------------------------------------------------------
# vision_impairment
# ---------------------------------------------------------------------------

class TestVisionImpairment:
    def test_perfect(self):
        assert vision_impairment(100.0) == 0.0

    def test_total(self):
        assert vision_impairment(0.0) == 100.0

    def test_partial(self):
        assert vision_impairment(70.0) == 30.0


# ---------------------------------------------------------------------------
# table5_whole_body_loss
# ---------------------------------------------------------------------------

class TestTable5:
    def test_zero(self):
        assert table5_whole_body_loss(0.0) == 0.0

    def test_high_impairment(self):
        assert table5_whole_body_loss(90.0) == 85.0
        assert table5_whole_body_loss(95.0) == 85.0
        assert table5_whole_body_loss(100.0) == 85.0

    def test_table_value(self):
        assert table5_whole_body_loss(50.0) == 45.0

    def test_interpolation(self):
        # Between 50% (45%) and 55% (50%)
        wbl = table5_whole_body_loss(52.5)
        assert 45.0 < wbl < 50.0

    def test_small_impairment(self):
        wbl = table5_whole_body_loss(1.0)
        assert wbl == 1.0


# ---------------------------------------------------------------------------
# combine_impairments
# ---------------------------------------------------------------------------

class TestCombineImpairments:
    def test_zero(self):
        assert combine_impairments(0.0, 0.0) == 0.0

    def test_one_zero(self):
        assert combine_impairments(30.0, 0.0) == 30.0

    def test_formula(self):
        # A=30, B=20 → 30 + 70*20/100 = 30 + 14 = 44.0
        assert combine_impairments(30.0, 20.0) == 44.0

    def test_cap_at_100(self):
        assert combine_impairments(100.0, 50.0) == 100.0

    def test_commutative_ish(self):
        # Not perfectly commutative due to rounding
        ab = combine_impairments(30.0, 20.0)
        ba = combine_impairments(20.0, 30.0)
        assert abs(ab - ba) < 0.2  # very close


class TestCombineMultiple:
    def test_empty(self):
        assert combine_multiple() == 0.0

    def test_single(self):
        assert combine_multiple(30.0) == 30.0

    def test_multiple(self):
        result = combine_multiple(30.0, 20.0, 10.0)
        # 30 + 70*20/100 = 44.0, then 44 + 56*10/100 = 49.6
        assert result == 49.6


# ---------------------------------------------------------------------------
# evaluate (full pipeline)
# ---------------------------------------------------------------------------

class TestEvaluate:
    def test_perfect_vision(self):
        res = evaluate(1.0, 1.0)
        assert res["right_eye_loss_pct"] == 0.0
        assert res["left_eye_loss_pct"] == 0.0
        assert res["binocular_eff_pct"] == 100.0
        assert res["vision_impairment_pct"] == 0.0
        assert res["whole_body_loss_pct"] == 0.0

    def test_with_field_loss(self):
        res = evaluate(0.5, 0.5, 30.0, 30.0)
        # Central loss: 15% each
        # Field loss: 30% each
        # Diplopia: 0%
        # Monocular eff: (100-15)/100 * (100-30)/100 * 1.0 * 100 = 59.5%
        assert res["right_eye_efficiency_pct"] == 59.5
        assert res["left_eye_efficiency_pct"] == 59.5

    def test_asymmetric(self):
        res = evaluate(1.0, 0.1)
        assert res["better_eye"] == "right"
        assert res["right_eye_efficiency_pct"] == 100.0
        assert res["left_eye_loss_pct"] > 0

    def test_returns_all_keys(self):
        res = evaluate(0.5, 0.3)
        expected_keys = [
            "right_va_decimal", "left_va_decimal",
            "right_central_loss_pct", "left_central_loss_pct",
            "right_field_loss_pct", "left_field_loss_pct",
            "right_diplopia_loss_pct", "left_diplopia_loss_pct",
            "right_eye_efficiency_pct", "left_eye_efficiency_pct",
            "right_eye_loss_pct", "left_eye_loss_pct",
            "better_eye", "binocular_eff_pct",
            "vision_impairment_pct", "whole_body_loss_pct",
        ]
        for key in expected_keys:
            assert key in res, f"Missing key: {key}"
