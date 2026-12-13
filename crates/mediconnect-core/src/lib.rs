//! MediConnect core engine.
//!
//! Genuinely-used application logic written in Rust and compiled to
//! WebAssembly: the appointment slot engine, blood donor compatibility
//! and ranking, revenue/statistics aggregation, appointment status
//! transitions and shared input validation.
//!
//! The JavaScript frontend calls these functions through
//! `src/services/coreEngine.js`, which lazily loads the WASM module and
//! falls back to a pure-JavaScript implementation of the same functions
//! if WebAssembly is unavailable, so the app never breaks.
//!
//! Every export takes a JSON string and returns a JSON string. That keeps
//! the boundary simple, versionable and identical for the JS fallback.

pub mod donors;
pub mod slots;
pub mod stats;
pub mod validation;

use serde::Serialize;
use wasm_bindgen::prelude::*;

/// Serialize a response, or a structured error object on failure. The JS
/// side treats an `error` field as "fall back to the JS implementation".
fn to_json<T: Serialize>(value: &T) -> String {
    serde_json::to_string(value)
        .unwrap_or_else(|e| format!("{{\"error\":\"serialization failed: {e}\"}}"))
}

fn parse<T: serde::de::DeserializeOwned>(input: &str) -> Result<T, String> {
    serde_json::from_str(input).map_err(|e| format!("{{\"error\":\"invalid input: {e}\"}}"))
}

/// Engine version, shown in the admin settings page diagnostics.
#[wasm_bindgen]
pub fn engine_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

/// Generate a doctor's slots for one day, marking booked/break/past.
///
/// Input: `{start, end, slotMinutes, breakStart?, breakEnd?, booked[],
/// date, today, nowTime?}` — output: `{slots: [{time, available,
/// reason?}], availableCount}`.
#[wasm_bindgen]
pub fn generate_slots(input: &str) -> String {
    match parse::<slots::SlotRequest>(input) {
        Ok(request) => to_json(&slots::generate_slots(&request)),
        Err(error) => error,
    }
}

/// Validate a booking request (past date, configured slot, duplicate
/// active slot). Output: `{ok, errorCode?, message?}`.
#[wasm_bindgen]
pub fn validate_booking(input: &str) -> String {
    match parse::<slots::BookingRequest>(input) {
        Ok(request) => to_json(&slots::validate_booking(&request)),
        Err(error) => error,
    }
}

/// Rank compatible blood donors for a patient.
/// Input: `{neededGroup, city, donors[]}` — output: `{ranked:
/// [{donorId, score, matchType, sameCity}], compatibleGroups[]}`.
#[wasm_bindgen]
pub fn rank_donors(input: &str) -> String {
    match parse::<donors::RankRequest>(input) {
        Ok(request) => to_json(&donors::rank_donors(&request)),
        Err(error) => error,
    }
}

/// Blood compatibility for one donor/recipient pair.
/// Input: `{donor, recipient}` — output: `{compatible, compatibleGroups}`.
#[wasm_bindgen]
pub fn blood_compatibility(input: &str) -> String {
    #[derive(serde::Deserialize)]
    struct Request {
        donor: String,
        recipient: String,
    }
    #[derive(Serialize)]
    struct Response {
        compatible: bool,
        #[serde(rename = "compatibleGroups")]
        compatible_groups: Vec<String>,
    }
    match parse::<Request>(input) {
        Ok(request) => to_json(&Response {
            compatible: donors::can_donate(&request.donor, &request.recipient),
            compatible_groups: donors::compatible_donor_groups(&request.recipient)
                .into_iter()
                .map(str::to_string)
                .collect(),
        }),
        Err(error) => error,
    }
}

/// Aggregate revenue (PAID only) and appointment statistics.
/// Input: `{payments[], appointments[], today}` — output: `{revenue,
/// appointments, revenueByDoctor, revenueByMonth}`.
#[wasm_bindgen]
pub fn aggregate_stats(input: &str) -> String {
    match parse::<stats::StatsRequest>(input) {
        Ok(request) => to_json(&stats::aggregate_stats(&request)),
        Err(error) => error,
    }
}

/// Check an appointment status transition for an actor.
/// Input: `{from, to, actor}` — output: `{allowed, allowedTargets}`.
#[wasm_bindgen]
pub fn validate_transition(input: &str) -> String {
    match parse::<validation::TransitionRequest>(input) {
        Ok(request) => to_json(&validation::validate_transition(&request)),
        Err(error) => error,
    }
}

/// Shared form validation. Input: `{email?, password?, phone?}` —
/// output: `{emailValid, passwordProblems, phoneValid}`.
#[wasm_bindgen]
pub fn validate_input(input: &str) -> String {
    match parse::<validation::InputRequest>(input) {
        Ok(request) => to_json(&validation::validate_input(&request)),
        Err(error) => error,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn json_boundary_round_trips() {
        let output = validate_booking(
            r#"{"doctorId":"d1","date":"2026-12-14","time":"10:00","reason":"Fever",
                "slotTimes":["10:00"],"existing":[],"today":"2026-12-13"}"#,
        );
        assert!(output.contains("\"ok\":true"), "unexpected output: {output}");
    }

    #[test]
    fn invalid_json_returns_structured_error() {
        let output = generate_slots("not json");
        assert!(output.contains("\"error\""), "unexpected output: {output}");
    }

    #[test]
    fn compatibility_export_matches_matrix() {
        let output = blood_compatibility(r#"{"donor":"O-","recipient":"AB+"}"#);
        assert!(output.contains("\"compatible\":true"));
        let output = blood_compatibility(r#"{"donor":"AB+","recipient":"O-"}"#);
        assert!(output.contains("\"compatible\":false"));
    }
}
