"""
Visual field test image analysis module.

Extracts VFI (Visual Field Index), MD (Mean Deviation), and PSD (Pattern
Standard Deviation) from Humphrey automated perimetry printout images using
OpenCV preprocessing + Tesseract OCR.

Privacy: all processing is in-memory; no files are written to disk.
"""

from __future__ import annotations

import io
import re
from dataclasses import dataclass, field
from typing import Optional

import cv2
import numpy as np

try:
    import pytesseract
except ImportError:
    pytesseract = None  # type: ignore[assignment]


# ---------------------------------------------------------------------------
# Data classes
# ---------------------------------------------------------------------------

@dataclass
class FieldOCRResult:
    """Result of visual field OCR extraction."""
    vfi: Optional[float] = None          # Visual Field Index (%)
    md: Optional[float] = None           # Mean Deviation (dB)
    psd: Optional[float] = None          # Pattern Standard Deviation (dB)
    confidence: float = 0.0              # 0.0 – 1.0
    raw_text: str = ""                   # full OCR text for debugging
    warnings: list[str] = field(default_factory=list)


# ---------------------------------------------------------------------------
# Image preprocessing
# ---------------------------------------------------------------------------

def _preprocess(img_bytes: bytes) -> np.ndarray:
    """Load image from bytes and preprocess for OCR.

    Steps: decode → grayscale → CLAHE contrast enhancement → Otsu threshold.
    """
    arr = np.frombuffer(img_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Cannot decode the uploaded image.")

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    # CLAHE for local contrast enhancement
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    enhanced = clahe.apply(gray)

    # Otsu binarisation
    _, thresh = cv2.threshold(enhanced, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)

    return thresh


def _preprocess_variants(img_bytes: bytes) -> list[np.ndarray]:
    """Return multiple preprocessed variants to maximise OCR hit rate."""
    arr = np.frombuffer(img_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Cannot decode the uploaded image.")

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    variants: list[np.ndarray] = []

    # Variant 1: CLAHE + Otsu
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    enhanced = clahe.apply(gray)
    _, t1 = cv2.threshold(enhanced, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    variants.append(t1)

    # Variant 2: simple threshold
    _, t2 = cv2.threshold(gray, 150, 255, cv2.THRESH_BINARY)
    variants.append(t2)

    # Variant 3: adaptive threshold
    t3 = cv2.adaptiveThreshold(gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                               cv2.THRESH_BINARY, 15, 8)
    variants.append(t3)

    # Variant 4: inverted
    variants.append(cv2.bitwise_not(t1))

    return variants


# ---------------------------------------------------------------------------
# OCR + parsing
# ---------------------------------------------------------------------------

_VFI_PATTERN = re.compile(
    r'VFI\s*[=:>]?\s*(\d{1,3})\s*%', re.IGNORECASE
)
_MD_PATTERN = re.compile(
    r'MD\s*[=:>]?\s*([+-]?\d{1,3}(?:\.\d{1,2})?)\s*dB', re.IGNORECASE
)
_PSD_PATTERN = re.compile(
    r'PSD\s*[=:>]?\s*(\d{1,3}(?:\.\d{1,2})?)\s*dB', re.IGNORECASE
)


def _ocr_image(img: np.ndarray) -> str:
    """Run Tesseract on a preprocessed image array."""
    if pytesseract is None:
        raise RuntimeError(
            "pytesseract is not installed. Install with: pip install pytesseract"
        )
    config = "--oem 3 --psm 6 -l eng"
    text: str = pytesseract.image_to_string(img, config=config)
    return text


def _parse_values(text: str) -> tuple[Optional[float], Optional[float], Optional[float]]:
    """Extract VFI, MD, PSD from OCR text."""
    vfi_match = _VFI_PATTERN.search(text)
    md_match = _MD_PATTERN.search(text)
    psd_match = _PSD_PATTERN.search(text)

    vfi = float(vfi_match.group(1)) if vfi_match else None
    md = float(md_match.group(1)) if md_match else None
    psd = float(psd_match.group(1)) if psd_match else None

    return vfi, md, psd


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def extract_field_data(img_bytes: bytes) -> FieldOCRResult:
    """Extract VFI/MD/PSD from a Humphrey visual field printout image.

    Parameters
    ----------
    img_bytes : raw bytes of the uploaded image file.

    Returns
    -------
    FieldOCRResult with extracted values and confidence score.
    """
    result = FieldOCRResult()
    warnings: list[str] = []

    try:
        variants = _preprocess_variants(img_bytes)
    except ValueError as exc:
        result.warnings.append(str(exc))
        return result

    all_texts: list[str] = []
    best_vfi: Optional[float] = None
    best_md: Optional[float] = None
    best_psd: Optional[float] = None

    for variant in variants:
        try:
            text = _ocr_image(variant)
        except RuntimeError as exc:
            result.warnings.append(str(exc))
            return result

        all_texts.append(text)
        vfi, md, psd = _parse_values(text)

        if vfi is not None and best_vfi is None:
            best_vfi = vfi
        if md is not None and best_md is None:
            best_md = md
        if psd is not None and best_psd is None:
            best_psd = psd

        # Early exit if we got everything
        if best_vfi is not None and best_md is not None and best_psd is not None:
            break

    result.vfi = best_vfi
    result.md = best_md
    result.psd = best_psd
    result.raw_text = "\n---\n".join(all_texts)

    # Confidence heuristic
    found = sum(1 for v in [best_vfi, best_md, best_psd] if v is not None)
    if found == 3:
        result.confidence = 0.9
    elif found >= 1:
        result.confidence = 0.5
    else:
        result.confidence = 0.0
        warnings.append("VFI/MD/PSD를 자동으로 추출하지 못했습니다. 수동 입력이 필요합니다.")

    # Sanity checks
    if best_vfi is not None and not (0 <= best_vfi <= 100):
        warnings.append(f"VFI 값({best_vfi}%)이 0-100 범위를 벗어납니다.")
        result.confidence = max(0.0, result.confidence - 0.3)

    result.warnings = warnings
    return result
