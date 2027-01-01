//! policy.rs — Document intake policy evaluator
//! Path: src-tauri/src/commands/shop/intake/policy.rs
//!
//! Integrity invariant:
//!   A policy can only reduce who approves — it can NEVER skip integrity checks.
//!   Any blocking warning always forces `Review` regardless of `mode`.

use crate::commands::shop::doc_core::DocPolicy;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum PolicyDecision {
    Review,
    Auto,
    Blocked,
}

impl PolicyDecision {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Review => "review",
            Self::Auto => "auto",
            Self::Blocked => "blocked",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IntakeWarning {
    pub code: String,
    pub message: String,
    pub blocking: bool,
    pub line_no: Option<usize>,
}

/// Evaluates whether an intake document may auto-create, must go to human review, or is blocked.
pub fn evaluate_policy(
    policy: &DocPolicy,
    kind: &str,
    amount: f64,
    warnings: &[IntakeWarning],
) -> PolicyDecision {
    // Hard integrity rule: any blocking warning ALWAYS forces human review.
    if warnings.iter().any(|w| w.blocking) {
        return PolicyDecision::Review;
    }

    let rule = match kind {
        "customer_po" => &policy.approval.customer_po,
        "vendor_invoice" => &policy.approval.vendor_invoice,
        _ => return PolicyDecision::Review,
    };

    match rule.mode.as_str() {
        "never" => PolicyDecision::Auto,
        "above_amount" => {
            if amount >= rule.amount {
                PolicyDecision::Review
            } else {
                PolicyDecision::Auto
            }
        }
        _ => PolicyDecision::Review,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_blocking_warning_always_forces_review() {
        let mut policy = DocPolicy::default();
        policy.approval.vendor_invoice.mode = "never".to_string();
        let w = vec![IntakeWarning {
            code: "arithmetic_mismatch".to_string(),
            message: "Totals differ".to_string(),
            blocking: true,
            line_no: None,
        }];
        assert_eq!(evaluate_policy(&policy, "vendor_invoice", 10.0, &w), PolicyDecision::Review);
        assert_eq!(evaluate_policy(&policy, "vendor_invoice", 10.0, &[]), PolicyDecision::Auto);
    }

    #[test]
    fn test_above_amount_threshold() {
        let mut policy = DocPolicy::default();
        policy.approval.customer_po.mode = "above_amount".to_string();
        policy.approval.customer_po.amount = 5000.0;
        assert_eq!(evaluate_policy(&policy, "customer_po", 4999.0, &[]), PolicyDecision::Auto);
        assert_eq!(evaluate_policy(&policy, "customer_po", 5000.0, &[]), PolicyDecision::Review);
    }
}
