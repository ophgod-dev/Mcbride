"""
Diplopia chart image analysis module.

Analyses an uploaded diplopia chart image to estimate the diplopia-related
impairment percentage by detecting red-pen markings and computing their
area ratio relative to the chart's total area.

Privacy: all processing is in-memory; no files are written to disk.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Optional

import cv2
import numpy as np


# ---------------------------------------------------------------------------
# Data classes
# ---------------------------------------------------------------------------

@dataclass
class DiplopiaResult:
    """Result of diplopia chart analysis."""
    red_area_ratio: float = 0.0        # fraction of chart covered by red marks
    estimated_loss_pct: float = 0.0    # mapped diplopia loss %
    rule_version: str = "rule_v1"      # which mapping rule was applied
    confidence: float = 0.0
    warnings: list[str] = field(default_factory=list)


# ---------------------------------------------------------------------------
# Mapping rules  (면적비율 → 복시 상실%)
# ---------------------------------------------------------------------------

def _map_rule_v1(area_ratio: float) -> float:
    """Default linear mapping: area ratio × 100 → diplopia loss %.

    This is a placeholder rule. In practice, it should be replaced with a
    clinically validated mapping table.

    Conservative: caps at 50% since diplopia alone rarely reaches 100%.
    """
    raw = area_ratio * 100.0
    return min(50.0, round(raw, 1))


def _map_rule_v2(area_ratio: float) -> float:
    """Alternative stepped mapping (example).

    area_ratio thresholds:
      0-5%   →  0%
      5-15%  → 10%
      15-30% → 20%
      30-50% → 30%
      50%+   → 40%
    """
    if area_ratio < 0.05:
        return 0.0
    elif area_ratio < 0.15:
        return 10.0
    elif area_ratio < 0.30:
        return 20.0
    elif area_ratio < 0.50:
        return 30.0
    else:
        return 40.0


_RULES = {
    "rule_v1": _map_rule_v1,
    "rule_v2": _map_rule_v2,
}


def available_rules() -> list[str]:
    """Return names of available mapping rules."""
    return list(_RULES.keys())


# ---------------------------------------------------------------------------
# Image analysis
# ---------------------------------------------------------------------------

def _extract_red_mask(img_bgr: np.ndarray) -> np.ndarray:
    """Extract red-pen markings from BGR image using HSV colour filtering.

    Red wraps around in HSV, so we combine two ranges:
      - H: 0-10, S: 50-255, V: 50-255
      - H: 160-180, S: 50-255, V: 50-255
    """
    hsv = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)

    # Lower red range
    lower1 = np.array([0, 50, 50])
    upper1 = np.array([10, 255, 255])
    mask1 = cv2.inRange(hsv, lower1, upper1)

    # Upper red range
    lower2 = np.array([160, 50, 50])
    upper2 = np.array([180, 255, 255])
    mask2 = cv2.inRange(hsv, lower2, upper2)

    combined = cv2.bitwise_or(mask1, mask2)

    # Clean up noise
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    combined = cv2.morphologyEx(combined, cv2.MORPH_OPEN, kernel)
    combined = cv2.morphologyEx(combined, cv2.MORPH_CLOSE, kernel)

    return combined


def _find_chart_region(img_bgr: np.ndarray) -> Optional[tuple[int, int, int, int]]:
    """Attempt to find the chart region (circle or rectangle).

    Returns (x, y, w, h) of the detected chart area, or None.
    """
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    blurred = cv2.GaussianBlur(gray, (9, 9), 2)

    # Try circle detection (Hough)
    circles = cv2.HoughCircles(
        blurred,
        cv2.HOUGH_GRADIENT,
        dp=1.2,
        minDist=100,
        param1=100,
        param2=50,
        minRadius=50,
        maxRadius=min(img_bgr.shape[:2]) // 2,
    )

    if circles is not None:
        circles = np.uint16(np.around(circles))
        # Take the largest circle
        best = max(circles[0], key=lambda c: c[2])
        cx, cy, r = int(best[0]), int(best[1]), int(best[2])
        x = max(0, cx - r)
        y = max(0, cy - r)
        w = min(img_bgr.shape[1] - x, 2 * r)
        h = min(img_bgr.shape[0] - y, 2 * r)
        return (x, y, w, h)

    return None


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def analyse_diplopia_chart(
    img_bytes: bytes,
    rule_version: str = "rule_v1",
) -> DiplopiaResult:
    """Analyse a diplopia chart image.

    Parameters
    ----------
    img_bytes : raw bytes of the uploaded image.
    rule_version : name of the area-to-loss mapping rule.

    Returns
    -------
    DiplopiaResult with estimated diplopia loss % and metadata.
    """
    result = DiplopiaResult(rule_version=rule_version)
    warnings: list[str] = []

    # Decode
    arr = np.frombuffer(img_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        result.warnings = ["이미지를 디코딩할 수 없습니다."]
        return result

    # Detect chart region
    region = _find_chart_region(img)
    if region is not None:
        x, y, w, h = region
        roi = img[y:y + h, x:x + w]
        total_pixels = w * h
    else:
        warnings.append("차트 영역을 자동 감지하지 못해 전체 이미지를 분석합니다.")
        roi = img
        total_pixels = img.shape[0] * img.shape[1]

    if total_pixels == 0:
        result.warnings = ["이미지 크기가 0입니다."]
        return result

    # Red mask
    red_mask = _extract_red_mask(roi)
    red_pixels = int(cv2.countNonZero(red_mask))
    area_ratio = red_pixels / total_pixels

    result.red_area_ratio = round(area_ratio, 4)

    # Map to loss %
    rule_fn = _RULES.get(rule_version, _map_rule_v1)
    if rule_version not in _RULES:
        warnings.append(f"알 수 없는 규칙 '{rule_version}', rule_v1을 사용합니다.")
    result.estimated_loss_pct = rule_fn(area_ratio)

    # Confidence
    if red_pixels > 100 and region is not None:
        result.confidence = 0.7
    elif red_pixels > 100:
        result.confidence = 0.5
    elif red_pixels > 0:
        result.confidence = 0.3
        warnings.append("빨간색 표시가 매우 적습니다. 결과를 확인해 주세요.")
    else:
        result.confidence = 0.0
        warnings.append("빨간색 표시를 감지하지 못했습니다. 수동 입력이 필요합니다.")

    result.warnings = warnings
    return result
