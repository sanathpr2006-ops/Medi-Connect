//! Blood donor matching.
//!
//! Implements the standard red-cell compatibility matrix (who can donate
//! to whom) and ranks registered donors for a patient who needs a given
//! blood group: exact group first, then other compatible groups,
//! available donors before unavailable ones, same city preferred.
//! O- is the universal donor; AB+ is the universal recipient.

use serde::{Deserialize, Serialize};

/// The eight supported blood groups.
pub const BLOOD_GROUPS: [&str; 8] = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

/// Split a group like "AB-" into (abo, rh_positive).
fn parse_group(group: &str) -> Option<(&str, bool)> {
    let group = group.trim().to_uppercase();
    // Leak is avoided by matching against the constant table instead.
    for known in BLOOD_GROUPS {
        if known == group {
            let (abo, rh) = known.split_at(known.len() - 1);
            return Some((abo, rh == "+"));
        }
    }
    None
}

/// Can `donor_group` red cells be given to a `recipient_group` patient?
///
/// Rules: the donor's ABO antigens must be a subset of the recipient's
/// (O has none, AB has both), and an Rh-positive donor can only give to
/// an Rh-positive recipient.
pub fn can_donate(donor_group: &str, recipient_group: &str) -> bool {
    let (Some((donor_abo, donor_rh)), Some((recipient_abo, recipient_rh))) = (
        parse_group(donor_group),
        parse_group(recipient_group),
    ) else {
        return false;
    };
    let abo_ok = match donor_abo {
        "O" => true,
        "A" => recipient_abo == "A" || recipient_abo == "AB",
        "B" => recipient_abo == "B" || recipient_abo == "AB",
        "AB" => recipient_abo == "AB",
        _ => false,
    };
    let rh_ok = !donor_rh || recipient_rh;
    abo_ok && rh_ok
}

/// Every donor group compatible with a recipient group, exact group first.
pub fn compatible_donor_groups(recipient_group: &str) -> Vec<&'static str> {
    let mut groups: Vec<&'static str> = BLOOD_GROUPS
        .iter()
        .copied()
        .filter(|g| can_donate(g, recipient_group))
        .collect();
    groups.sort_by_key(|g| if *g == recipient_group { 0 } else { 1 });
    groups
}

/// A donor as far as ranking cares. Contact details never enter the
/// engine; the UI joins them back by `donor_id` under consent rules.
#[derive(Debug, Clone, Deserialize)]
pub struct DonorCandidate {
    #[serde(rename = "donorId")]
    pub donor_id: String,
    #[serde(rename = "donorName")]
    pub donor_name: String,
    #[serde(rename = "bloodGroup")]
    pub blood_group: String,
    pub city: String,
    #[serde(rename = "isAvailable")]
    pub is_available: bool,
    #[serde(rename = "contactConsent", default)]
    pub contact_consent: bool,
}

/// Input for [`rank_donors`].
#[derive(Debug, Clone, Deserialize)]
pub struct RankRequest {
    /// The blood group the patient needs.
    #[serde(rename = "neededGroup")]
    pub needed_group: String,
    /// The patient's city, for same-city preference (may be empty).
    #[serde(default)]
    pub city: String,
    pub donors: Vec<DonorCandidate>,
}

/// One ranked donor with the reason it placed where it did.
#[derive(Debug, Clone, Serialize)]
pub struct RankedDonor {
    #[serde(rename = "donorId")]
    pub donor_id: String,
    /// Higher is a better match.
    pub score: i32,
    /// "exact" for the same group, "compatible" for another usable group.
    #[serde(rename = "matchType")]
    pub match_type: String,
    #[serde(rename = "sameCity")]
    pub same_city: bool,
}

/// Output of [`rank_donors`].
#[derive(Debug, Clone, Serialize)]
pub struct RankResponse {
    pub ranked: Vec<RankedDonor>,
    /// Donor groups that can help this patient, exact first.
    #[serde(rename = "compatibleGroups")]
    pub compatible_groups: Vec<String>,
}

/// Score one donor for a patient. `None` when incompatible.
///
/// Scoring: exact group 100, other compatible group 60; available +25;
/// same city +15; contact consent +5 (reachable donors help faster).
pub fn donor_score(donor: &DonorCandidate, needed_group: &str, city: &str) -> Option<i32> {
    if !can_donate(&donor.blood_group, needed_group) {
        return None;
    }
    let mut score = if donor.blood_group == needed_group { 100 } else { 60 };
    if donor.is_available {
        score += 25;
    }
    if !city.trim().is_empty() && donor.city.trim().eq_ignore_ascii_case(city.trim()) {
        score += 15;
    }
    if donor.contact_consent {
        score += 5;
    }
    Some(score)
}

/// Rank all compatible donors for a patient, best first. Ties break by
/// name so the order is stable between the Rust engine and JS fallback.
pub fn rank_donors(request: &RankRequest) -> RankResponse {
    let mut ranked: Vec<(RankedDonor, String)> = request
        .donors
        .iter()
        .filter_map(|donor| {
            let score = donor_score(donor, &request.needed_group, &request.city)?;
            let same_city = !request.city.trim().is_empty()
                && donor.city.trim().eq_ignore_ascii_case(request.city.trim());
            Some((
                RankedDonor {
                    donor_id: donor.donor_id.clone(),
                    score,
                    match_type: if donor.blood_group == request.needed_group {
                        "exact".to_string()
                    } else {
                        "compatible".to_string()
                    },
                    same_city,
                },
                donor.donor_name.clone(),
            ))
        })
        .collect();
    ranked.sort_by(|a, b| b.0.score.cmp(&a.0.score).then_with(|| a.1.cmp(&b.1)));
    RankResponse {
        ranked: ranked.into_iter().map(|(r, _)| r).collect(),
        compatible_groups: compatible_donor_groups(&request.needed_group)
            .into_iter()
            .map(str::to_string)
            .collect(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn o_negative_is_universal_donor() {
        for recipient in BLOOD_GROUPS {
            assert!(can_donate("O-", recipient), "O- should donate to {recipient}");
        }
    }

    #[test]
    fn ab_positive_is_universal_recipient() {
        for donor in BLOOD_GROUPS {
            assert!(can_donate(donor, "AB+"), "{donor} should donate to AB+");
        }
    }

    #[test]
    fn rh_positive_cannot_give_to_rh_negative() {
        assert!(!can_donate("O+", "O-"));
        assert!(!can_donate("A+", "A-"));
        assert!(can_donate("A-", "A+"));
    }

    #[test]
    fn abo_rules_are_enforced() {
        assert!(can_donate("A-", "AB-"));
        assert!(!can_donate("A-", "B-"));
        assert!(!can_donate("AB-", "A-"));
        assert!(can_donate("B+", "AB+"));
        assert!(!can_donate("B+", "A+"));
    }

    #[test]
    fn unknown_groups_never_match() {
        assert!(!can_donate("X+", "A+"));
        assert!(!can_donate("A+", "Z-"));
        assert!(!can_donate("", ""));
    }

    #[test]
    fn compatible_groups_exact_first() {
        assert_eq!(compatible_donor_groups("O-"), vec!["O-"]);
        let for_a_positive = compatible_donor_groups("A+");
        assert_eq!(for_a_positive[0], "A+");
        assert_eq!(for_a_positive.len(), 4); // A+, A-, O+, O-
        assert_eq!(compatible_donor_groups("AB+").len(), 8);
    }

    fn donor(id: &str, name: &str, group: &str, city: &str, available: bool) -> DonorCandidate {
        DonorCandidate {
            donor_id: id.into(),
            donor_name: name.into(),
            blood_group: group.into(),
            city: city.into(),
            is_available: available,
            contact_consent: true,
        }
    }

    #[test]
    fn ranking_prefers_exact_available_same_city() {
        let request = RankRequest {
            needed_group: "A+".into(),
            city: "Bengaluru".into(),
            donors: vec![
                donor("1", "Compatible Far", "O+", "Mysuru", true),
                donor("2", "Exact Far", "A+", "Mysuru", true),
                donor("3", "Exact Near", "A+", "Bengaluru", true),
                donor("4", "Exact Near Unavailable", "A+", "Bengaluru", false),
                donor("5", "Incompatible", "B+", "Bengaluru", true),
            ],
        };
        let response = rank_donors(&request);
        let ids: Vec<&str> = response.ranked.iter().map(|r| r.donor_id.as_str()).collect();
        assert_eq!(ids, vec!["3", "2", "4", "1"]);
        assert_eq!(response.ranked[0].match_type, "exact");
        assert!(response.ranked[0].same_city);
        assert_eq!(response.ranked[3].match_type, "compatible");
    }

    #[test]
    fn ranking_excludes_incompatible_and_handles_empty() {
        let request = RankRequest {
            needed_group: "O-".into(),
            city: String::new(),
            donors: vec![donor("1", "Only O Plus", "O+", "Bengaluru", true)],
        };
        assert!(rank_donors(&request).ranked.is_empty());
        let empty = RankRequest {
            needed_group: "A+".into(),
            city: String::new(),
            donors: vec![],
        };
        assert!(rank_donors(&empty).ranked.is_empty());
    }
}
