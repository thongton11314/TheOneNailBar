//! Seasons, holidays and nail designs from `content/seasons.toml`.
//!
//! The page picks a season and holiday in the visitor's browser, so this
//! module only checks the file and turns it into JSON for the page.

use serde::Deserialize;
use std::collections::HashSet;

pub const EFFECTS: [&str; 7] = ["snow", "petals", "leaves", "sparkles", "hearts", "embers", "none"];
pub const SURPRISES: [&str; 8] = ["butterfly", "fireflies", "leaf", "snowflake", "cupid", "bats", "firework", "none"];
pub const FLYBYS: [&str; 3] = ["sleigh", "witch", "none"];
pub const GIFTS: [&str; 9] =
    ["box", "envelope", "pumpkin", "flower", "shell", "acorn", "snowglobe", "champagne", "none"];
pub const PILES: [&str; 7] = ["snow", "petals", "leaves", "hearts", "glitter", "cobwebs", "none"];
pub const SERVICES: [&str; 3] = ["nails", "lashes", "waxing"];

#[derive(Deserialize)]
pub struct Seasons {
    #[serde(default)]
    pub sparkle_cursor: bool,
    pub season: Vec<Season>,
    #[serde(default)]
    pub holiday: Vec<Holiday>,
    pub design: Vec<Design>,
}

#[derive(Deserialize)]
pub struct Season {
    pub id: String,
    pub name: String,
    pub months: Vec<u32>,
    pub effect: String,
    pub accent: String,
    pub featured: String,
    pub greeting: String,
    pub hero_word: String,
    pub shades: Vec<Shade>,
    #[serde(flatten)]
    pub extras: Extras,
    pub designs: Vec<String>,
}

/// A polish colour visitors can pour over the site.
#[derive(Deserialize)]
pub struct Shade {
    pub name: String,
    pub color: String,
}

/// Checks a "#rrggbb" colour.
pub fn hex_color(s: &str) -> Result<(), String> {
    match s.strip_prefix('#') {
        Some(h) if h.len() == 6 && h.bytes().all(|b| b.is_ascii_hexdigit()) => Ok(()),
        _ => Err(format!("colour \"{s}\" should look like \"#a30d2d\"")),
    }
}

/// Optional touches shared by seasons and holidays. A holiday's value wins
/// over its season's.
#[derive(Deserialize, Default)]
pub struct Extras {
    pub flyby: Option<String>,
    pub surprise: Option<String>,
    pub gift: Option<String>,
    pub gift_title: Option<String>,
    pub gift_cta: Option<String>,
    pub pile: Option<String>,
    pub countdown_to: Option<String>,
    pub countdown_text: Option<String>,
    pub countdown_cta: Option<String>,
}

impl Extras {
    fn check(&self, owner: &str) -> Result<(), String> {
        let one_of = |v: &Option<String>, field: &str, list: &[&str]| -> Result<(), String> {
            match v {
                Some(x) if !list.contains(&x.as_str()) => {
                    Err(format!("{owner}: {field} \"{x}\" should be one of {}", list.join(", ")))
                }
                _ => Ok(()),
            }
        };
        one_of(&self.flyby, "flyby", &FLYBYS)?;
        one_of(&self.surprise, "surprise", &SURPRISES)?;
        one_of(&self.gift, "gift", &GIFTS)?;
        one_of(&self.pile, "pile", &PILES)?;
        if let Some(d) = &self.countdown_to {
            month_day(d).map_err(|e| format!("{owner}: countdown_to {e}"))?;
        }
        Ok(())
    }

    fn json(&self, str: &impl Fn(&str) -> String) -> String {
        let opt = |v: &Option<String>| v.as_deref().map_or("null".to_string(), str);
        format!(
            "\"flyby\":{},\"surprise\":{},\"gift\":{},\"gift_title\":{},\"gift_cta\":{},\"pile\":{},\"countdown_to\":{},\"countdown_text\":{},\"countdown_cta\":{}",
            opt(&self.flyby),
            opt(&self.surprise),
            opt(&self.gift),
            opt(&self.gift_title),
            opt(&self.gift_cta),
            opt(&self.pile),
            opt(&self.countdown_to),
            opt(&self.countdown_text),
            opt(&self.countdown_cta)
        )
    }
}

#[derive(Deserialize)]
pub struct Holiday {
    pub id: String,
    pub name: String,
    pub start: String,
    pub end: String,
    pub effect: Option<String>,
    pub accent: Option<String>,
    pub greeting: Option<String>,
    pub hero_word: Option<String>,
    #[serde(default)]
    pub shades: Vec<Shade>,
    #[serde(flatten)]
    pub extras: Extras,
    pub designs: Vec<String>,
}

#[derive(Deserialize)]
pub struct Design {
    pub id: String,
    pub name: String,
    pub swatch: String,
    pub fingers: Vec<String>,
}

/// Checks a "MM-DD" date.
fn month_day(s: &str) -> Result<(), String> {
    let bad = || format!("date \"{s}\" should look like \"10-31\" (month-day)");
    let (m, d) = s.split_once('-').ok_or_else(bad)?;
    let (m, d): (u32, u32) = (m.parse().map_err(|_| bad())?, d.parse().map_err(|_| bad())?);
    let days = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if m == 0 || m > 12 || d == 0 || d > days[m as usize - 1] || s.len() != 5 {
        return Err(bad());
    }
    Ok(())
}

impl Seasons {
    pub fn parse(raw: &str) -> Result<Self, String> {
        let s: Seasons = toml::from_str(raw).map_err(|e| format!("content/seasons.toml: {e}"))?;
        s.check().map_err(|e| format!("content/seasons.toml: {e}"))?;
        Ok(s)
    }

    /// Whether `id` is one of the seasons or holidays.
    pub fn has_id(&self, id: &str) -> bool {
        self.season.iter().any(|s| s.id == id) || self.holiday.iter().any(|h| h.id == id)
    }

    fn check(&self) -> Result<(), String> {
        let mut ids = HashSet::new();
        for d in &self.design {
            if !ids.insert(d.id.as_str()) {
                return Err(format!("design \"{}\" is listed twice", d.id));
            }
            if d.fingers.len() != 5 {
                return Err(format!(
                    "design \"{}\" needs 5 fingers (index, middle, ring, pinky, thumb), found {}",
                    d.id,
                    d.fingers.len()
                ));
            }
        }
        let known = |list: &[String], owner: &str| -> Result<(), String> {
            if list.is_empty() {
                return Err(format!("{owner} needs at least one design"));
            }
            for id in list {
                if !ids.contains(id.as_str()) {
                    return Err(format!("{owner} uses design \"{id}\", which has no [[design]] entry"));
                }
            }
            Ok(())
        };
        let effect_ok = |e: &str, owner: &str| -> Result<(), String> {
            if EFFECTS.contains(&e) {
                Ok(())
            } else {
                Err(format!("{owner}: effect \"{e}\" should be one of {}", EFFECTS.join(", ")))
            }
        };

        let shades_ok = |list: &[Shade], owner: &str| -> Result<(), String> {
            if list.len() > 6 {
                return Err(format!("{owner} has {} shades, but only 6 fit", list.len()));
            }
            list.iter()
                .try_for_each(|s| hex_color(&s.color).map_err(|e| format!("{owner}: shade \"{}\": {e}", s.name)))
        };

        let mut months = [0u8; 13];
        for s in &self.season {
            let owner = format!("season \"{}\"", s.id);
            known(&s.designs, &owner)?;
            effect_ok(&s.effect, &owner)?;
            s.extras.check(&owner)?;
            if s.shades.is_empty() {
                return Err(format!("{owner} needs at least one shade"));
            }
            shades_ok(&s.shades, &owner)?;
            if !SERVICES.contains(&s.featured.as_str()) {
                return Err(format!("{owner}: featured should be nails, lashes or waxing"));
            }
            for &m in &s.months {
                if !(1..=12).contains(&m) {
                    return Err(format!("{owner}: month {m} should be 1 to 12"));
                }
                months[m as usize] += 1;
            }
        }
        for m in 1..=12 {
            match months[m] {
                1 => {}
                0 => return Err(format!("no season covers month {m}")),
                _ => return Err(format!("month {m} is in more than one season")),
            }
        }
        for h in &self.holiday {
            let owner = format!("holiday \"{}\"", h.id);
            known(&h.designs, &owner)?;
            if let Some(e) = &h.effect {
                effect_ok(e, &owner)?;
            }
            h.extras.check(&owner)?;
            shades_ok(&h.shades, &owner)?;
            month_day(&h.start).map_err(|e| format!("{owner}: start {e}"))?;
            month_day(&h.end).map_err(|e| format!("{owner}: end {e}"))?;
        }
        Ok(())
    }

    /// JSON for the page. `str` turns a string into a JSON string literal.
    pub fn to_json(&self, str: impl Fn(&str) -> String) -> String {
        let list = |v: &[String]| format!("[{}]", v.iter().map(|s| str(s)).collect::<Vec<_>>().join(","));
        let opt = |v: &Option<String>| v.as_deref().map_or("null".to_string(), &str);
        let shades = |v: &[Shade]| {
            let items = v.iter().map(|s| format!("{{\"name\":{},\"color\":{}}}", str(&s.name), str(&s.color)));
            format!("[{}]", items.collect::<Vec<_>>().join(","))
        };
        let designs = self
            .design
            .iter()
            .map(|d| {
                format!(
                    "{}:{{\"name\":{},\"swatch\":{},\"fingers\":{}}}",
                    str(&d.id),
                    str(&d.name),
                    str(&d.swatch),
                    list(&d.fingers)
                )
            })
            .collect::<Vec<_>>()
            .join(",");
        let seasons = self
            .season
            .iter()
            .map(|s| {
                format!(
                    "{{\"id\":{},\"name\":{},\"months\":[{}],\"effect\":{},\"accent\":{},\"featured\":{},\"greeting\":{},\"hero_word\":{},\"shades\":{},{},\"designs\":{}}}",
                    str(&s.id),
                    str(&s.name),
                    s.months.iter().map(|m| m.to_string()).collect::<Vec<_>>().join(","),
                    str(&s.effect),
                    str(&s.accent),
                    str(&s.featured),
                    str(&s.greeting),
                    str(&s.hero_word),
                    shades(&s.shades),
                    s.extras.json(&str),
                    list(&s.designs)
                )
            })
            .collect::<Vec<_>>()
            .join(",");
        let holidays = self
            .holiday
            .iter()
            .map(|h| {
                format!(
                    "{{\"id\":{},\"name\":{},\"start\":{},\"end\":{},\"effect\":{},\"accent\":{},\"greeting\":{},\"hero_word\":{},\"shades\":{},{},\"designs\":{}}}",
                    str(&h.id),
                    str(&h.name),
                    str(&h.start),
                    str(&h.end),
                    opt(&h.effect),
                    opt(&h.accent),
                    opt(&h.greeting),
                    opt(&h.hero_word),
                    shades(&h.shades),
                    h.extras.json(&str),
                    list(&h.designs)
                )
            })
            .collect::<Vec<_>>()
            .join(",");
        // "</" is escaped so the JSON can sit inside a <script> tag.
        let sparkle = self.sparkle_cursor;
        format!("{{\"sparkle_cursor\":{sparkle},\"designs\":{{{designs}}},\"seasons\":[{seasons}],\"holidays\":[{holidays}]}}").replace("</", "<\\/")
    }
}
