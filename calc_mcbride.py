"""
McBride-based disability calculation module (유하엘 format).

All percentages are expressed as float values in [0, 100].
Results are rounded to 1 decimal place (half-up at the second decimal).
"""

from __future__ import annotations

import math
from typing import Optional


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _round1(value: float) -> float:
    """Round to 1 decimal place using half-up rounding (standard in Korean
    disability evaluation)."""
    return math.floor(value * 10 + 0.5) / 10


# ---------------------------------------------------------------------------
# Central vision loss  (시력 상실률)
# ---------------------------------------------------------------------------

# McBride Table – decimal VA  →  monocular vision loss %
# Source: 맥브라이드 별표4 (시력 상실률표)
_VA_LOSS_TABLE: list[tuple[float, float]] = [
    (1.0,   0.0),
    (0.9,   1.0),
    (0.8,   3.0),
    (0.7,   5.0),
    (0.6,   10.0),
    (0.5,   15.0),
    (0.4,   25.0),
    (0.3,   35.0),
    (0.2,   50.0),
    (0.15,  57.5),
    (0.1,   65.0),
    (0.08,  70.0),
    (0.06,  75.0),
    (0.04,  80.0),
    (0.02,  90.0),
    (0.0,  100.0),
]


def va_to_central_loss(va_decimal: float) -> float:
    """Convert decimal visual acuity to central vision loss % (시력 상실률).

    Uses linear interpolation between table entries.
    """
    if va_decimal >= 1.0:
        return 0.0
    if va_decimal <= 0.0:
        return 100.0

    # Table is sorted descending by VA
    for i in range(len(_VA_LOSS_TABLE) - 1):
        va_hi, loss_hi = _VA_LOSS_TABLE[i]
        va_lo, loss_lo = _VA_LOSS_TABLE[i + 1]
        if va_lo <= va_decimal <= va_hi:
            if va_hi == va_lo:
                return loss_hi
            ratio = (va_hi - va_decimal) / (va_hi - va_lo)
            return _round1(loss_hi + ratio * (loss_lo - loss_hi))
    return 0.0


# ---------------------------------------------------------------------------
# Field loss  (시야 상실률)
# ---------------------------------------------------------------------------

def vfi_to_field_loss(vfi_pct: float) -> float:
    """Convert VFI (Visual Field Index, %) to field loss %.

    시야 효율 = VFI  →  시야 상실% = 100 - VFI
    """
    loss = 100.0 - vfi_pct
    return _round1(max(0.0, min(100.0, loss)))


# ---------------------------------------------------------------------------
# Monocular efficiency & loss  (단안 효율 / 단안 상실률)
# ---------------------------------------------------------------------------

def monocular_efficiency(
    central_loss_pct: float,
    field_loss_pct: float,
    diplopia_loss_pct: float,
) -> float:
    """Calculate monocular efficiency (단안 효율 %).

    단안 효율(%) = (100 - 중심시력상실%) / 100
                 × (100 - 시야상실%) / 100
                 × (100 - 복시/안구운동상실%) / 100
                 × 100
    """
    eff = (
        (100.0 - central_loss_pct) / 100.0
        * (100.0 - field_loss_pct) / 100.0
        * (100.0 - diplopia_loss_pct) / 100.0
        * 100.0
    )
    return _round1(max(0.0, min(100.0, eff)))


def monocular_loss(efficiency_pct: float) -> float:
    """단안 상실률(%) = 100 - 단안 효율(%)"""
    return _round1(100.0 - efficiency_pct)


# ---------------------------------------------------------------------------
# Binocular efficiency & vision impairment  (두눈시효율 / 시각장해도)
# ---------------------------------------------------------------------------

def binocular_efficiency(better_eff: float, worse_eff: float) -> float:
    """두눈시효율(%) = (3 × 좋은눈 효율 + 나쁜눈 효율) / 4"""
    return _round1((3.0 * better_eff + worse_eff) / 4.0)


def vision_impairment(binocular_eff_pct: float) -> float:
    """시각계통 장해도(%) = 100 - 두눈시효율"""
    return _round1(100.0 - binocular_eff_pct)


# ---------------------------------------------------------------------------
# McBride Table 5 – vision impairment → whole-body loss  (별표5 매핑)
# ---------------------------------------------------------------------------

# 계단식 규칙: (impairment_lower_bound, whole_body_loss)
# 시각장해 90~100% → 전신 85%
_TABLE5: list[tuple[float, float]] = [
    (0.0,   0.0),
    (1.0,   1.0),
    (5.0,   5.0),
    (10.0,  9.0),
    (15.0,  13.0),
    (20.0,  17.0),
    (25.0,  21.0),
    (30.0,  25.0),
    (35.0,  30.0),
    (40.0,  35.0),
    (45.0,  40.0),
    (50.0,  45.0),
    (55.0,  50.0),
    (60.0,  55.0),
    (65.0,  60.0),
    (70.0,  65.0),
    (75.0,  70.0),
    (80.0,  75.0),
    (85.0,  80.0),
    (90.0,  85.0),
    (95.0,  85.0),
    (100.0, 85.0),
]


def table5_whole_body_loss(vision_impairment_pct: float) -> float:
    """Map vision system impairment % to whole-body labor capacity loss %
    (맥브라이드 별표5).

    Uses stepped (floor) interpolation between table entries.
    If vision impairment is 90-100%, returns 85%.
    """
    if vision_impairment_pct <= 0.0:
        return 0.0
    if vision_impairment_pct >= 90.0:
        return 85.0

    # Linear interpolation between adjacent rows
    for i in range(len(_TABLE5) - 1):
        lo_imp, lo_wbl = _TABLE5[i]
        hi_imp, hi_wbl = _TABLE5[i + 1]
        if lo_imp <= vision_impairment_pct < hi_imp:
            if hi_imp == lo_imp:
                return _round1(lo_wbl)
            ratio = (vision_impairment_pct - lo_imp) / (hi_imp - lo_imp)
            return _round1(lo_wbl + ratio * (hi_wbl - lo_wbl))
    return 85.0


# ---------------------------------------------------------------------------
# Combined impairment (병합)
# ---------------------------------------------------------------------------

def combine_impairments(a: float, b: float) -> float:
    """Combine two impairments using the AMA combined-value formula:
    Combined = A + (100 - A) * B / 100
    """
    combined = a + (100.0 - a) * b / 100.0
    return _round1(min(100.0, combined))


def combine_multiple(*values: float) -> float:
    """Combine multiple impairments sequentially."""
    result = 0.0
    for v in values:
        result = combine_impairments(result, v)
    return result


# ---------------------------------------------------------------------------
# Full pipeline  (전체 평가 파이프라인)
# ---------------------------------------------------------------------------

def evaluate(
    right_va: float,
    left_va: float,
    right_field_loss_pct: float = 0.0,
    left_field_loss_pct: float = 0.0,
    right_diplopia_loss_pct: float = 0.0,
    left_diplopia_loss_pct: float = 0.0,
    other_impairments: Optional[list[float]] = None,
) -> dict:
    """Run the full McBride evaluation pipeline.

    Parameters
    ----------
    right_va, left_va : decimal visual acuity (e.g. 0.5)
    right_field_loss_pct, left_field_loss_pct : field loss % (0-100)
    right_diplopia_loss_pct, left_diplopia_loss_pct : diplopia/motility loss %
    other_impairments : additional whole-body impairments to combine

    Returns
    -------
    dict with all intermediate and final values.
    """
    # Central vision loss
    r_central = va_to_central_loss(right_va)
    l_central = va_to_central_loss(left_va)

    # Monocular efficiency
    r_eff = monocular_efficiency(r_central, right_field_loss_pct, right_diplopia_loss_pct)
    l_eff = monocular_efficiency(l_central, left_field_loss_pct, left_diplopia_loss_pct)

    # Monocular loss
    r_loss = monocular_loss(r_eff)
    l_loss = monocular_loss(l_eff)

    # Binocular
    better_eff = max(r_eff, l_eff)
    worse_eff = min(r_eff, l_eff)
    binoc_eff = binocular_efficiency(better_eff, worse_eff)
    vis_imp = vision_impairment(binoc_eff)

    # Whole-body
    whole_body = table5_whole_body_loss(vis_imp)

    # Optional combination
    if other_impairments:
        whole_body = combine_multiple(whole_body, *other_impairments)

    return {
        "right_va_decimal": right_va,
        "left_va_decimal": left_va,
        "right_central_loss_pct": r_central,
        "left_central_loss_pct": l_central,
        "right_field_loss_pct": _round1(right_field_loss_pct),
        "left_field_loss_pct": _round1(left_field_loss_pct),
        "right_diplopia_loss_pct": _round1(right_diplopia_loss_pct),
        "left_diplopia_loss_pct": _round1(left_diplopia_loss_pct),
        "right_eye_efficiency_pct": r_eff,
        "left_eye_efficiency_pct": l_eff,
        "right_eye_loss_pct": r_loss,
        "left_eye_loss_pct": l_loss,
        "better_eye": "right" if r_eff >= l_eff else "left",
        "binocular_eff_pct": binoc_eff,
        "vision_impairment_pct": vis_imp,
        "whole_body_loss_pct": whole_body,
    }
