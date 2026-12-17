//! Builds The One Nail Bar website.
//!
//! Reads `content/salon.toml`, renders `templates/index.html`, and writes the
//! finished site, plus everything in `static/`, to `dist/`.
//!
//! Usage: `cargo run --release [-- <output-dir>]`

use askama::Template;
use serde::Deserialize;
use std::{env, fs, io, path::Path, process};

#[derive(Deserialize)]
struct Content {
    salon: Salon,
    hours: Vec<Hours>,
    stats: Vec<Stat>,
    ritual: Vec<RitualStep>,
    signature: Vec<Signature>,
    menu: Vec<MenuCategory>,
    drinks: Vec<Drink>,
    policy: Policy,
    gallery: Vec<Photo>,
    nail_designs: Vec<NailDesign>,
    offer: Option<Offer>,
}

#[derive(Deserialize)]
struct Salon {
    name: String,
    tagline: String,
    phone_display: String,
    phone_tel: String,
    email: String,
    street: String,
    city_line: String,
    booking_url: String,
    maps_url: String,
    maps_embed_query: String,
    site_url: String,
    facebook: String,
    instagram: String,
    yelp: String,
    card_fee_percent: f64,
    google_reviews_url: String,
    gift_card_url: Option<String>,
    price_range: String,
}

#[derive(Deserialize)]
struct Hours {
    day: String,
    opens: String,
    closes: String,
}

#[derive(Deserialize)]
struct Stat {
    value: String,
    label: String,
}

#[derive(Deserialize)]
struct RitualStep {
    title: String,
    text: String,
}

#[derive(Deserialize)]
struct Signature {
    label: String,
    name: String,
    price: String,
    text: String,
    badge: Option<String>,
}

#[derive(Deserialize)]
struct MenuCategory {
    id: String,
    name: String,
    items: Vec<MenuItem>,
}

#[derive(Deserialize)]
struct MenuItem {
    name: String,
    price: String,
    text: Option<String>,
}

#[derive(Deserialize)]
struct Drink {
    name: String,
    text: String,
}

#[derive(Deserialize)]
struct Policy {
    items: Vec<String>,
}

#[derive(Deserialize)]
struct Offer {
    title: String,
    text: String,
}

#[derive(Deserialize)]
struct NailDesign {
    id: String,
    name: String,
    swatch: String,
}

#[derive(Deserialize)]
struct Photo {
    file: String,
    alt: String,
}

/// A menu row with both prices already formatted.
struct PriceRow<'a> {
    name: &'a str,
    text: Option<&'a str>,
    cash: String,
    card: String,
}

struct PricedCategory<'a> {
    id: &'a str,
    name: &'a str,
    rows: Vec<PriceRow<'a>>,
}

struct HoursRow<'a> {
    day: &'a str,
    display: String,
}

#[derive(Template)]
#[template(path = "index.html")]
struct IndexPage<'a> {
    c: &'a Content,
    menu: Vec<PricedCategory<'a>>,
    hours: Vec<HoursRow<'a>>,
    roman: [&'static str; 8],
    maps_embed_url: String,
    json_ld: String,
}

/// Parses a price such as "45" or "45+" into (amount, starts_at).
fn parse_price(raw: &str) -> Result<(f64, bool), String> {
    let starts_at = raw.ends_with('+');
    let amount = raw
        .trim_end_matches('+')
        .trim()
        .parse::<f64>()
        .map_err(|_| format!("invalid price {raw:?}"))?;
    Ok((amount, starts_at))
}

fn format_money(amount: f64, cents: bool, starts_at: bool) -> String {
    let plus = if starts_at { "+" } else { "" };
    if cents {
        format!("${amount:.2}{plus}")
    } else {
        format!("${amount:.0}{plus}")
    }
}

/// Card price = cash price plus the card fee, rounded to the cent.
fn card_price(cash: f64, fee_percent: f64) -> f64 {
    (cash * (1.0 + fee_percent / 100.0) * 100.0 + 1e-6).round() / 100.0
}

/// "09:30" -> "9:30 AM"
fn display_time(hhmm: &str) -> Result<String, String> {
    let (h, m) = hhmm
        .split_once(':')
        .ok_or_else(|| format!("invalid time {hhmm:?}"))?;
    let h: u32 = h.parse().map_err(|_| format!("invalid time {hhmm:?}"))?;
    let suffix = if h >= 12 { "PM" } else { "AM" };
    let h12 = match h % 12 {
        0 => 12,
        x => x,
    };
    Ok(format!("{h12}:{m} {suffix}"))
}

fn url_encode(s: &str) -> String {
    s.bytes()
        .map(|b| match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                (b as char).to_string()
            }
            b' ' => "+".to_string(),
            _ => format!("%{b:02X}"),
        })
        .collect()
}

fn json_str(s: &str) -> String {
    let mut out = String::from("\"");
    for ch in s.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '<' => out.push_str("\\u003c"),
            c if (c as u32) < 0x20 => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out.push('"');
    out
}

/// schema.org NailSalon data so search engines can show hours and contact info.
fn build_json_ld(c: &Content) -> String {
    let s = &c.salon;
    let (street, rest) = (s.street.as_str(), s.city_line.as_str());
    // city_line looks like "Aubrey, TX 76227"
    let (city, region_zip) = rest.split_once(", ").unwrap_or((rest, ""));
    let (region, zip) = region_zip.split_once(' ').unwrap_or((region_zip, ""));
    let hours: Vec<String> = c
        .hours
        .iter()
        .map(|h| {
            format!(
                r#"{{"@type":"OpeningHoursSpecification","dayOfWeek":{},"opens":{},"closes":{}}}"#,
                json_str(&h.day),
                json_str(&h.opens),
                json_str(&h.closes)
            )
        })
        .collect();
    format!(
        r#"{{"@context":"https://schema.org","@type":"NailSalon","name":{},"url":{},"image":{},"logo":{},"priceRange":{},"hasMap":{},"areaServed":"Aubrey, TX","telephone":{},"email":{},"address":{{"@type":"PostalAddress","streetAddress":{},"addressLocality":{},"addressRegion":{},"postalCode":{},"addressCountry":"US"}},"openingHoursSpecification":[{}],"sameAs":[{},{},{}]}}"#,
        json_str(&s.name),
        json_str(&s.site_url),
        json_str(&format!("{}/assets/salon-interior.jpg", s.site_url)),
        json_str(&format!("{}/assets/logo.png", s.site_url)),
        json_str(&s.price_range),
        json_str(&s.maps_url),
        json_str(&s.phone_tel),
        json_str(&s.email),
        json_str(street),
        json_str(city),
        json_str(region),
        json_str(zip),
        hours.join(","),
        json_str(&s.facebook),
        json_str(&s.instagram),
        json_str(&s.yelp),
    )
}

fn copy_dir(from: &Path, to: &Path) -> io::Result<()> {
    fs::create_dir_all(to)?;
    for entry in fs::read_dir(from)? {
        let entry = entry?;
        let target = to.join(entry.file_name());
        if entry.file_type()?.is_dir() {
            copy_dir(&entry.path(), &target)?;
        } else {
            fs::copy(entry.path(), target)?;
        }
    }
    Ok(())
}

fn build(out_dir: &Path) -> Result<(), String> {
    let raw = fs::read_to_string("content/salon.toml")
        .map_err(|e| format!("reading content/salon.toml: {e}"))?;
    let c: Content = toml::from_str(&raw).map_err(|e| format!("content/salon.toml: {e}"))?;
    let fee = c.salon.card_fee_percent;

    let menu = c
        .menu
        .iter()
        .map(|cat| {
            let rows = cat
                .items
                .iter()
                .map(|item| {
                    let (cash, plus) = parse_price(&item.price)
                        .map_err(|e| format!("{} / {}: {e}", cat.name, item.name))?;
                    Ok(PriceRow {
                        name: &item.name,
                        text: item.text.as_deref(),
                        cash: format_money(cash, cash.fract() != 0.0, plus),
                        card: format_money(card_price(cash, fee), true, plus),
                    })
                })
                .collect::<Result<Vec<_>, String>>()?;
            Ok(PricedCategory { id: &cat.id, name: &cat.name, rows })
        })
        .collect::<Result<Vec<_>, String>>()?;

    let hours = c
        .hours
        .iter()
        .map(|h| {
            Ok(HoursRow {
                day: &h.day,
                display: format!("{} – {}", display_time(&h.opens)?, display_time(&h.closes)?),
            })
        })
        .collect::<Result<Vec<_>, String>>()?;

    if c.nail_designs.is_empty() {
        return Err("content/salon.toml: add at least one [[nail_designs]] entry".into());
    }

    let page = IndexPage {
        menu,
        hours,
        roman: ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"],
        maps_embed_url: format!(
            "https://www.google.com/maps?q={}&output=embed",
            url_encode(&c.salon.maps_embed_query)
        ),
        json_ld: build_json_ld(&c),
        c: &c,
    };
    let html = page.render().map_err(|e| format!("rendering page: {e}"))?;

    if out_dir.exists() {
        fs::remove_dir_all(out_dir).map_err(|e| format!("clearing {}: {e}", out_dir.display()))?;
    }
    copy_dir(Path::new("static"), out_dir).map_err(|e| format!("copying static/: {e}"))?;
    fs::write(out_dir.join("index.html"), html).map_err(|e| format!("writing index.html: {e}"))?;
    // Search engine files.
    let base = c.salon.site_url.trim_end_matches('/');
    fs::write(
        out_dir.join("robots.txt"),
        format!("User-agent: *\nAllow: /\nSitemap: {base}/sitemap.xml\n"),
    )
    .map_err(|e| format!("writing robots.txt: {e}"))?;
    fs::write(
        out_dir.join("sitemap.xml"),
        format!("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n  <url><loc>{base}/</loc></url>\n</urlset>\n"),
    )
    .map_err(|e| format!("writing sitemap.xml: {e}"))?;
    // Lets GitHub Pages serve files and folders as-is.
    fs::write(out_dir.join(".nojekyll"), "").map_err(|e| format!("writing .nojekyll: {e}"))?;

    println!("Built {} into {}/", c.salon.name, out_dir.display());
    Ok(())
}

fn main() {
    let out = env::args().nth(1).unwrap_or_else(|| "dist".into());
    if let Err(e) = build(Path::new(&out)) {
        eprintln!("error: {e}");
        process::exit(1);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn card_prices_match_current_menu() {
        // Pairs copied from the salon's current published menu.
        for (cash, card) in [
            (105.0, 106.94),
            (87.0, 88.61),
            (57.0, 58.05),
            (25.0, 25.46),
            (12.0, 12.22),
            (8.0, 8.15),
            (65.0, 66.20),
            (5.0, 5.09),
            (10.0, 10.19),
            (30.0, 30.56),
            (50.0, 50.93),
        ] {
            assert_eq!(card_price(cash, 1.85), card, "cash ${cash}");
        }
    }

    #[test]
    fn parses_starting_prices() {
        assert_eq!(parse_price("45+").unwrap(), (45.0, true));
        assert_eq!(parse_price("57").unwrap(), (57.0, false));
        assert!(parse_price("abc").is_err());
    }

    #[test]
    fn formats_times() {
        assert_eq!(display_time("09:30").unwrap(), "9:30 AM");
        assert_eq!(display_time("19:30").unwrap(), "7:30 PM");
        assert_eq!(display_time("12:00").unwrap(), "12:00 PM");
    }

    #[test]
    fn content_file_builds() {
        let dir = env::temp_dir().join("theonenailbar-test-dist");
        build(&dir).unwrap();
        let html = fs::read_to_string(dir.join("index.html")).unwrap();
        assert!(html.contains("Heaven Touch Pedicure"));
        assert!(html.contains("$106.94"));
        assert!(dir.join("assets/logo.png").exists());
        assert!(dir.join("sitemap.xml").exists());
        assert!(html.contains("Book this look"));
        // JSON-LD must be valid enough to contain the business type and price range.
        assert!(html.contains(r#""@type":"NailSalon""#) && html.contains(r#""priceRange":"$$""#));
    }
}
