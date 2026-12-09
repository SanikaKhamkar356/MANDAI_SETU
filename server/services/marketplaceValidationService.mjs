/**
 * Backend Validation Service for Buyer Marketplace Requirements & Selling Offers
 */

export function validatePurchaseRequirementPayload(body) {
  const errors = [];

  if (body?.buyerVerified !== true) {
    errors.push('Admin verification is required before a Buyer can publish purchase requirements.');
  }

  const commodity = String(body?.commodity || '').trim();
  const variety = String(body?.variety || '').trim();
  const grade = String(body?.grade || '').trim();
  const requiredQuantityQtl = Number(body?.requiredQuantityQtl);
  const targetPricePerQtl = Number(body?.targetPricePerQtl);
  const deliveryLocation = String(body?.deliveryLocation || '').trim();
  const deadline = String(body?.deadline || '').trim();
  const notes = String(body?.notes || '').trim();

  if (commodity.length < 2 || commodity.length > 60) {
    errors.push('Commodity must be between 2 and 60 characters.');
  }
  if (variety.length < 1 || variety.length > 60) {
    errors.push('Variety must be specified.');
  }
  if (!['A', 'B', 'C'].includes(grade)) {
    errors.push('Grade must be A, B, or C.');
  }
  if (!Number.isFinite(requiredQuantityQtl) || requiredQuantityQtl < 1 || requiredQuantityQtl > 50000) {
    errors.push('Required quantity must be between 1 and 50,000 quintals.');
  }
  if (!Number.isFinite(targetPricePerQtl) || targetPricePerQtl < 100 || targetPricePerQtl > 100000) {
    errors.push('Target price must be between ₹100 and ₹100,000 per quintal.');
  }
  if (deliveryLocation.length < 2 || deliveryLocation.length > 120) {
    errors.push('Delivery location must be between 2 and 120 characters.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
    errors.push('Deadline must be a valid YYYY-MM-DD date.');
  } else {
    const todayIso = new Date().toISOString().slice(0, 10);
    if (deadline < todayIso) {
      errors.push('Deadline date cannot be in the past.');
    }
  }
  if (notes.length > 400) {
    errors.push('Notes must not exceed 400 characters.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      commodity,
      variety,
      grade,
      requiredQuantityQtl: Math.round(requiredQuantityQtl),
      targetPricePerQtl: Math.round(targetPricePerQtl),
      deliveryLocation,
      deadline,
      notes,
    },
  };
}

export function validateSellingOfferPayload(body) {
  const errors = [];

  const commodity = String(body?.commodity || '').trim();
  const variety = String(body?.variety || '').trim();
  const grade = String(body?.grade || '').trim();
  const offeredQuantityQtl = Number(body?.offeredQuantityQtl);
  const offeredPricePerQtl = Number(body?.offeredPricePerQtl);
  const notes = String(body?.notes || '').trim();

  if (commodity.length < 2 || commodity.length > 60) {
    errors.push('Commodity must be between 2 and 60 characters.');
  }
  if (variety.length < 1 || variety.length > 60) {
    errors.push('Variety must be specified.');
  }
  if (!['A', 'B', 'C'].includes(grade)) {
    errors.push('Quality grade must be A, B, or C.');
  }
  if (!Number.isFinite(offeredQuantityQtl) || offeredQuantityQtl < 1 || offeredQuantityQtl > 50000) {
    errors.push('Offered quantity must be between 1 and 50,000 quintals.');
  }
  if (!Number.isFinite(offeredPricePerQtl) || offeredPricePerQtl < 100 || offeredPricePerQtl > 100000) {
    errors.push('Offered price must be between ₹100 and ₹100,000 per quintal.');
  }
  if (notes.length > 400) {
    errors.push('Offer notes must not exceed 400 characters.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      commodity,
      variety,
      grade,
      offeredQuantityQtl: Math.round(offeredQuantityQtl),
      offeredPricePerQtl: Math.round(offeredPricePerQtl),
      notes,
    },
  };
}
