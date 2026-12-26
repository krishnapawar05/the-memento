export type StockState = "in_stock" | "low_stock" | "out_of_stock";

export function availableStock(inventory: { onHand: number; reserved: number } | null | undefined): number {
  if (!inventory) return 0;
  return Math.max(0, inventory.onHand - inventory.reserved);
}

export function stockState(inventory: { onHand: number; reserved: number; reorderPoint: number } | null | undefined): StockState {
  const available = availableStock(inventory);
  if (available <= 0) return "out_of_stock";
  if (inventory && available <= inventory.reorderPoint) return "low_stock";
  return "in_stock";
}

export function effectivePriceMinor(variant: { priceMinor: number; discountedPriceMinor: number | null }): number {
  return variant.discountedPriceMinor ?? variant.priceMinor;
}

export type PrintCheckResult = {
  status: "PASSED" | "WARNING" | "FAILED";
  notes: string;
  details: {
    requiredWidthPx: number;
    requiredHeightPx: number;
    uploadedWidthPx: number | null;
    uploadedHeightPx: number | null;
    effectiveWidthPx: number | null;
    effectiveHeightPx: number | null;
    coverageRatio: number | null;
    zoom: number;
    screenPreviewOnly: true;
  };
};

/**
 * Validates whether a customer upload meets the selected variant's manufacturing pixel requirements.
 * Never treats decorative screen previews as print-ready automatically.
 */
export function evaluatePrintQuality(params: {
  requiredWidthPx: number | null;
  requiredHeightPx: number | null;
  uploadWidthPx: number | null;
  uploadHeightPx: number | null;
  zoom: number;
  requiresPhoto: boolean;
}): PrintCheckResult {
  const reqW = params.requiredWidthPx ?? 1200;
  const reqH = params.requiredHeightPx ?? 1200;
  const safeZoom = Math.min(3, Math.max(1, params.zoom));

  if (params.uploadWidthPx === null || params.uploadHeightPx === null) {
    if (params.requiresPhoto) {
      return {
        status: "FAILED",
        notes: "Upload a photograph before submitting this personalised design for print validation.",
        details: {
          requiredWidthPx: reqW,
          requiredHeightPx: reqH,
          uploadedWidthPx: null,
          uploadedHeightPx: null,
          effectiveWidthPx: null,
          effectiveHeightPx: null,
          coverageRatio: null,
          zoom: safeZoom,
          screenPreviewOnly: true,
        },
      };
    }
    return {
      status: "PASSED",
      notes: "Text-only customisation passes layout checks. Final print proof will be verified before fulfilment.",
      details: {
        requiredWidthPx: reqW,
        requiredHeightPx: reqH,
        uploadedWidthPx: null,
        uploadedHeightPx: null,
        effectiveWidthPx: null,
        effectiveHeightPx: null,
        coverageRatio: null,
        zoom: safeZoom,
        screenPreviewOnly: true,
      },
    };
  }

  // Higher zoom crops into a smaller portion of the source photo, reducing effective pixels.
  const effectiveWidthPx = Math.floor(params.uploadWidthPx / safeZoom);
  const effectiveHeightPx = Math.floor(params.uploadHeightPx / safeZoom);
  const ratio = Math.min(effectiveWidthPx / reqW, effectiveHeightPx / reqH);
  const roundedRatio = Math.round(ratio * 100) / 100;

  if (ratio >= 1) {
    return {
      status: "PASSED",
      notes: `Effective crop (${effectiveWidthPx}×${effectiveHeightPx} px) meets the ${reqW}×${reqH} px print requirement. Final print check runs again at order confirmation.`,
      details: {
        requiredWidthPx: reqW,
        requiredHeightPx: reqH,
        uploadedWidthPx: params.uploadWidthPx,
        uploadedHeightPx: params.uploadHeightPx,
        effectiveWidthPx,
        effectiveHeightPx,
        coverageRatio: roundedRatio,
        zoom: safeZoom,
        screenPreviewOnly: true,
      },
    };
  }

  if (ratio >= 0.7) {
    return {
      status: "WARNING",
      notes: `Effective crop (${effectiveWidthPx}×${effectiveHeightPx} px) is slightly below the recommended ${reqW}×${reqH} px. Reduce zoom or upload a higher-resolution photo for crisp results.`,
      details: {
        requiredWidthPx: reqW,
        requiredHeightPx: reqH,
        uploadedWidthPx: params.uploadWidthPx,
        uploadedHeightPx: params.uploadHeightPx,
        effectiveWidthPx,
        effectiveHeightPx,
        coverageRatio: roundedRatio,
        zoom: safeZoom,
        screenPreviewOnly: true,
      },
    };
  }

  return {
    status: "FAILED",
    notes: `Resolution too low (${effectiveWidthPx}×${effectiveHeightPx} px vs ${reqW}×${reqH} px required). Screen preview is not print-ready. Please upload a higher-resolution image or reduce zoom.`,
    details: {
      requiredWidthPx: reqW,
      requiredHeightPx: reqH,
      uploadedWidthPx: params.uploadWidthPx,
      uploadedHeightPx: params.uploadHeightPx,
      effectiveWidthPx,
      effectiveHeightPx,
      coverageRatio: roundedRatio,
      zoom: safeZoom,
      screenPreviewOnly: true,
    },
  };
}
