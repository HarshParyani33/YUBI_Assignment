import {
  ClientProfile,
  RiskClassification,
  RiskTolerance,
  ValidatedClientPolicy,
} from '../../../shared/types';

const RISK_ORDER: Record<RiskClassification, number> = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
};

const TOLERANCE_TO_MAX_ASSET_RISK: Record<RiskTolerance, RiskClassification> = {
  LOW: 'LOW',
  MODERATE: 'MEDIUM',
  HIGH: 'HIGH',
};

export class ClientProfilingAgent {
  /**
   * Validates a client investment policy for completeness, internal consistency,
   * and conflicting constraints. Any invalid policy blocks all trading downstream.
   */
  validatePolicy(profile: ClientProfile): ValidatedClientPolicy {
    const conflicts: string[] = [];

    if (!profile.clientId || !profile.name) {
      conflicts.push('Missing clientId or client name');
    }
    if (!(profile.initialInvestment > 0)) {
      conflicts.push('Initial investment must be positive');
    }
    if (!profile.allowedCategories || profile.allowedCategories.length === 0) {
      conflicts.push('At least one allowed asset category is required');
    }

    const overlap = profile.allowedCategories.filter((c) =>
      profile.restrictedCategories.includes(c)
    );
    if (overlap.length > 0) {
      conflicts.push(
        `Conflicting category policy: categories appear in both allowed and restricted (${overlap.join(', ')})`
      );
    }

    if (profile.minCashRequirementPct < 0 || profile.minCashRequirementPct > 0.95) {
      conflicts.push('minCashRequirementPct must be between 0 and 0.95');
    }
    if (profile.minCashRequirementAmount < 0) {
      conflicts.push('minCashRequirementAmount cannot be negative');
    }
    if (profile.minCashRequirementAmount > profile.initialInvestment) {
      conflicts.push('minCashRequirementAmount exceeds initial investment');
    }
    if (profile.maxExposurePerAsset <= 0 || profile.maxExposurePerAsset > 1) {
      conflicts.push('maxExposurePerAsset must be in (0, 1]');
    }
    if (profile.maxDrawdownTolerancePct <= 0 || profile.maxDrawdownTolerancePct > 1) {
      conflicts.push('maxDrawdownTolerancePct must be in (0, 1]');
    }

    const effectiveAllowedCategories = profile.allowedCategories.filter(
      (c) => !profile.restrictedCategories.includes(c)
    );

    const totalCategoryCapacity = effectiveAllowedCategories.reduce((acc, cat) => {
      const cap = profile.maxExposurePerCategory[cat] ?? 1;
      return acc + cap;
    }, 0);

    if (totalCategoryCapacity + profile.minCashRequirementPct < 0.999) {
      conflicts.push(
        `Infeasible allocation capacity: category caps (${totalCategoryCapacity.toFixed(2)}) + min cash (${profile.minCashRequirementPct.toFixed(2)}) < 1.00`
      );
    }

    const tolRisk = TOLERANCE_TO_MAX_ASSET_RISK[profile.riskTolerance];
    const policyRisk = profile.maxAllowedAssetRisk;
    const effectiveMaxAssetRisk =
      RISK_ORDER[tolRisk] <= RISK_ORDER[policyRisk] ? tolRisk : policyRisk;

    const allErrors = [...(profile.policyErrors ?? []), ...conflicts];
    const policyValid = profile.policyValid !== false && allErrors.length === 0;

    return {
      ...profile,
      policyValid,
      policyErrors: allErrors,
      conflicts,
      effectiveAllowedCategories,
      effectiveMaxAssetRisk,
      validatedAt: new Date().toISOString(),
    };
  }
}
