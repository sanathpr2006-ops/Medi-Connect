//! Appointment status transitions and shared input validation.
//!
//! The same rules run in the JavaScript fallback; keeping them in the
//! core engine means the form validation, the data layer and any future
//! client all agree on what is allowed.

use serde::{Deserialize, Serialize};

/// Every appointment status, in lifecycle order.
pub const APPOINTMENT_STATUSES: [&str; 5] = [
    "PENDING",
    "CONFIRMED",
    "REJECTED",
    "COMPLETED",
    "CANCELLED",
];

/// Statuses reachable from `from`, before actor restrictions.
pub fn transitions_from(from: &str) -> Vec<&'static str> {
    match from {
        "PENDING" => vec!["CONFIRMED", "REJECTED", "CANCELLED"],
        "CONFIRMED" => vec!["COMPLETED", "CANCELLED", "REJECTED"],
        _ => vec![],
    }
}

/// Statuses `actor` ("PATIENT", "DOCTOR" or "ADMIN") may set from `from`.
/// Patients may only cancel their own appointment.
pub fn allowed_transitions(from: &str, actor: &str) -> Vec<&'static str> {
    let all = transitions_from(from);
    if actor == "PATIENT" {
        all.into_iter().filter(|s| *s == "CANCELLED").collect()
    } else {
        all
    }
}

/// Input for [`validate_transition`].
#[derive(Debug, Clone, Deserialize)]
pub struct TransitionRequest {
    pub from: String,
    pub to: String,
    pub actor: String,
}

/// Output of [`validate_transition`].
#[derive(Debug, Clone, Serialize)]
pub struct TransitionResponse {
    pub allowed: bool,
    #[serde(rename = "allowedTargets")]
    pub allowed_targets: Vec<String>,
}

/// Check one status change and report everything the actor may do next.
pub fn validate_transition(request: &TransitionRequest) -> TransitionResponse {
    let targets = allowed_transitions(&request.from, &request.actor);
    TransitionResponse {
        allowed: targets.iter().any(|t| *t == request.to),
        allowed_targets: targets.into_iter().map(str::to_string).collect(),
    }
}

/// A patient may cancel a pending/confirmed appointment not in the past.
pub fn can_cancel(status: &str, date: &str, today: &str) -> bool {
    crate::slots::is_active_status(status) && date >= today
}

/// Pragmatic email check shared by the auth forms: one "@", a dot in the
/// domain, no spaces. Real deliverability is proven by Supabase Auth.
pub fn is_valid_email(email: &str) -> bool {
    let email = email.trim();
    if email.is_empty() || email.contains(char::is_whitespace) {
        return false;
    }
    let Some((local, domain)) = email.split_once('@') else {
        return false;
    };
    if local.is_empty() || domain.is_empty() || domain.contains('@') {
        return false;
    }
    match domain.rsplit_once('.') {
        Some((host, tld)) => !host.is_empty() && tld.len() >= 2,
        None => false,
    }
}

/// Problems with a password, in the wording the forms display. An empty
/// list means the password is acceptable (8+ chars, a letter, a number).
pub fn password_problems(password: &str) -> Vec<String> {
    let mut problems = Vec::new();
    if password.chars().count() < 8 {
        problems.push("at least 8 characters".to_string());
    }
    if !password.chars().any(|c| c.is_ascii_alphabetic()) {
        problems.push("a letter".to_string());
    }
    if !password.chars().any(|c| c.is_ascii_digit()) {
        problems.push("a number".to_string());
    }
    problems
}

/// Phone check: 10–15 digits, allowing +, spaces, dashes and brackets.
pub fn is_valid_phone(phone: &str) -> bool {
    let digits: String = phone.chars().filter(|c| c.is_ascii_digit()).collect();
    let only_allowed = phone
        .chars()
        .all(|c| c.is_ascii_digit() || matches!(c, '+' | ' ' | '-' | '(' | ')'));
    only_allowed && (10..=15).contains(&digits.len())
}

/// Input for [`validate_input`]; every field optional.
#[derive(Debug, Clone, Deserialize, Default)]
pub struct InputRequest {
    #[serde(default)]
    pub email: Option<String>,
    #[serde(default)]
    pub password: Option<String>,
    #[serde(default)]
    pub phone: Option<String>,
}

/// Output of [`validate_input`]. Missing fields report `null`/empty.
#[derive(Debug, Clone, Serialize)]
pub struct InputResponse {
    #[serde(rename = "emailValid")]
    pub email_valid: Option<bool>,
    #[serde(rename = "passwordProblems")]
    pub password_problems: Vec<String>,
    #[serde(rename = "phoneValid")]
    pub phone_valid: Option<bool>,
}

/// Validate whichever form fields were supplied.
pub fn validate_input(request: &InputRequest) -> InputResponse {
    InputResponse {
        email_valid: request.email.as_deref().map(is_valid_email),
        password_problems: request
            .password
            .as_deref()
            .map(password_problems)
            .unwrap_or_default(),
        phone_valid: request.phone.as_deref().map(is_valid_phone),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normal_lifecycle_is_allowed() {
        assert!(validate_transition(&TransitionRequest {
            from: "PENDING".into(),
            to: "CONFIRMED".into(),
            actor: "DOCTOR".into(),
        })
        .allowed);
        assert!(validate_transition(&TransitionRequest {
            from: "CONFIRMED".into(),
            to: "COMPLETED".into(),
            actor: "ADMIN".into(),
        })
        .allowed);
    }

    #[test]
    fn terminal_states_have_no_exits() {
        for from in ["COMPLETED", "CANCELLED", "REJECTED"] {
            assert!(transitions_from(from).is_empty(), "{from} should be terminal");
        }
    }

    #[test]
    fn patients_may_only_cancel() {
        assert_eq!(allowed_transitions("PENDING", "PATIENT"), vec!["CANCELLED"]);
        assert_eq!(allowed_transitions("CONFIRMED", "PATIENT"), vec!["CANCELLED"]);
        assert!(!validate_transition(&TransitionRequest {
            from: "PENDING".into(),
            to: "CONFIRMED".into(),
            actor: "PATIENT".into(),
        })
        .allowed);
    }

    #[test]
    fn can_cancel_rules() {
        assert!(can_cancel("PENDING", "2026-12-13", "2026-12-13"));
        assert!(can_cancel("CONFIRMED", "2026-12-20", "2026-12-13"));
        assert!(!can_cancel("PENDING", "2026-12-01", "2026-12-13"));
        assert!(!can_cancel("COMPLETED", "2026-12-13", "2026-12-13"));
    }

    #[test]
    fn email_validation() {
        assert!(is_valid_email("patient@gmail.com"));
        assert!(is_valid_email("a.b@hospital.co.in"));
        assert!(!is_valid_email("not-an-email"));
        assert!(!is_valid_email("two@@example.com"));
        assert!(!is_valid_email("missing@tld"));
        assert!(!is_valid_email("sp ace@example.com"));
        assert!(!is_valid_email(""));
    }

    #[test]
    fn password_rules_match_the_forms() {
        assert!(password_problems("Secret123").is_empty());
        assert!(password_problems("short").contains(&"at least 8 characters".to_string()));
        assert!(password_problems("onlyletters").contains(&"a number".to_string()));
        assert!(password_problems("12345678").contains(&"a letter".to_string()));
    }

    #[test]
    fn phone_validation() {
        assert!(is_valid_phone("9812345678"));
        assert!(is_valid_phone("+91 98123 45678"));
        assert!(!is_valid_phone("12345"));
        assert!(!is_valid_phone("call-me-maybe"));
    }

    #[test]
    fn validate_input_reports_each_field() {
        let response = validate_input(&InputRequest {
            email: Some("bad".into()),
            password: Some("Secret123".into()),
            phone: None,
        });
        assert_eq!(response.email_valid, Some(false));
        assert!(response.password_problems.is_empty());
        assert_eq!(response.phone_valid, None);
    }
}
