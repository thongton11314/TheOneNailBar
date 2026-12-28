//! Builds The One Nail Bar website.
//!
//! Reads `content/salon.toml` and `content/seasons.toml`, renders `templates/index.html`, and writes the
//! finished site, plus everything in `static/`, to `dist/`.
//!
//! Usage: `cargo run --release [-- <output-dir>]`

mod assistants;
mod seasons;

use askama::Template;
use serde::Deserialize;
use std::{env, fs, io, path::Path, process};

#[derive(Deserialize)]
struct Content {
    salon: Salon,
    hours: Vec<Hours>,
    #[serde(default)]
    closed: Vec<Closed>,
    stats: Vec<Stat>,
    ritual: Vec<RitualStep>,
    signature: Vec<Signature>,
    menu: Vec<MenuCategory>,
    drinks: Vec<Drink>,
    policy: Vec<PolicyGroup>,
    question: Vec<Question>,
    collection: Vec<Collection>,
    gallery: Vec<Photo>,
    /// Computer-made design ideas, always labeled and kept apart from `gallery`.
    #[serde(default)]
    ideas: Vec<IdeaSet>,
    lash_styles: Vec<LashStyle>,
    waxing: Waxing,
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
    cities: Vec<String>,
    neighbors: Vec<String>,
    location: (f64, f64),
    facebook: String,
    instagram: String,
    yelp: String,
    card_fee_percent: f64,
    google_reviews_url: String,
    google_rating: String,
    google_review_count: String,
    google_write_review_url: String,
    yelp_write_review_url: String,
    gift_card_url: Option<String>,
    price_range: String,
}

#[derive(Deserialize)]
struct Hours {
    day: String,
    opens: String,
    closes: String,
}

/// A day the salon is closed, and what the top of every page says on it.
#[derive(Deserialize)]
struct Closed {
    /// Like "2026-12-25". `static/script.js` compares it with the date in Aubrey.
    date: String,
    notice: String,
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
    /// The heading on /services, in the words people search for. Without it, `name` is used.
    title: Option<String>,
    /// A sentence or two about the category, shown on /services.
    intro: Option<String>,
    items: Vec<MenuItem>,
}

#[derive(Deserialize)]
struct MenuItem {
    name: String,
    /// Like "45" or "45+". Without it, the menu says "Ask us".
    price: Option<String>,
    text: Option<String>,
}

#[derive(Deserialize)]
struct Drink {
    name: String,
    text: String,
    /// Served only to guests 21 and over.
    #[serde(default)]
    alcohol: bool,
}

/// A common question. One with an empty answer is left out of the site.
#[derive(Deserialize)]
struct Question {
    ask: String,
    answer: String,
}

impl Question {
    /// "Do you take walk-ins?" -> "do-you-take-walk-ins", used to count openings.
    fn id(&self) -> String {
        let words: Vec<String> = self
            .ask
            .to_lowercase()
            .split(|ch: char| !ch.is_ascii_alphanumeric())
            .filter(|w| !w.is_empty())
            .map(String::from)
            .collect();
        words.join("-").chars().take(60).collect()
    }
}

#[derive(Deserialize)]
struct PolicyGroup {
    id: String,
    name: String,
    /// Menu category that also shows these lines.
    show_with: Option<String>,
    items: Vec<String>,
}

#[derive(Deserialize)]
struct Offer {
    title: String,
    text: String,
}

#[derive(Deserialize)]
struct LashStyle {
    id: String,
    name: String,
    text: String,
}

#[derive(Deserialize)]
struct Waxing {
    highlights: Vec<String>,
}

/// A group of gallery photos that visitors can filter by.
#[derive(Deserialize)]
struct Collection {
    id: String,
    name: String,
    /// Seasons and holidays that move this group to the front.
    #[serde(default)]
    when: Vec<String>,
}

#[derive(Deserialize)]
struct Photo {
    file: String,
    name: String,
    shape: String,
    #[serde(rename = "in")]
    groups: Vec<String>,
    alt: String,
    shade: String,
    shade_name: String,
    /// A short story about the look and its title, shown with the photo's first group.
    moment: Option<String>,
    story: Option<String>,
}

/// Design ideas that show together under one heading.
#[derive(Deserialize)]
struct IdeaSet {
    name: String,
    text: Option<String>,
    look: Vec<Photo>,
}

impl Photo {
    /// "nails-01.jpg" -> "nails-01", used in links to a single photo.
    fn id(&self) -> &str {
        self.file.split('.').next().unwrap_or(&self.file)
    }
}

/// A menu row with both prices already formatted. Both are empty when the salon gives the price on request.
struct PriceRow<'a> {
    name: &'a str,
    text: Option<&'a str>,
    cash: String,
    card: String,
}

struct PricedCategory<'a> {
    id: &'a str,
    name: &'a str,
    title: &'a str,
    intro: Option<&'a str>,
    rows: Vec<PriceRow<'a>>,
}

/// A waxing price shown beside the 3D wax display.
struct WaxPrice<'a> {
    name: &'a str,
    cash: String,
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
    maps_embed_url: String,
    json_ld: String,
    waxing: Vec<WaxPrice<'a>>,
    theme_json: String,
    /// Added to script and style addresses, so browsers fetch them again after a change.
    version: String,
    /// Whether the menu shows each category's `intro`.
    intros: bool,
    /// Whether the visit part is the main content of its own page.
    own_page: bool,
}

/// /services: the full menu. The home page shows the same parts of these four pages.
#[derive(Template)]
#[template(path = "services.html")]
struct ServicesPage<'a> {
    c: &'a Content,
    menu: &'a [PricedCategory<'a>],
    json_ld: &'a str,
    theme_json: &'a str,
    version: &'a str,
    intros: bool,
}

#[derive(Template)]
#[template(path = "gallery.html")]
struct GalleryPage<'a> {
    c: &'a Content,
    json_ld: &'a str,
    theme_json: &'a str,
    version: &'a str,
}

#[derive(Template)]
#[template(path = "about-us.html")]
struct AboutPage<'a> {
    c: &'a Content,
    json_ld: &'a str,
    theme_json: &'a str,
    version: &'a str,
}

#[derive(Template)]
#[template(path = "contact-us.html")]
struct ContactPage<'a> {
    c: &'a Content,
    hours: &'a [HoursRow<'a>],
    maps_embed_url: &'a str,
    json_ld: &'a str,
    theme_json: &'a str,
    version: &'a str,
    own_page: bool,
}

/// The salon's private page of visitor numbers. The Worker shows it at /taps.
#[derive(Template)]
#[template(path = "insights.html")]
struct InsightsPage<'a> {
    names: String,
    version: &'a str,
}

/// The names behind the ids that static/count.js sends.
fn count_names(c: &Content) -> String {
    let list = |pairs: Vec<(String, String)>| {
        let pairs: Vec<String> = pairs.iter().map(|(k, v)| format!("{}:{v}", json_str(k))).collect();
        format!("{{{}}}", pairs.join(","))
    };
    let looks = c.gallery.iter().chain(c.ideas.iter().flat_map(|s| &s.look));
    format!(
        r#"{{"service":{},"group":{},"question":{},"look":{}}}"#,
        list(
            c.menu
                .iter()
                .map(|m| (m.id.clone(), json_str(&m.name)))
                .chain([("drinks".to_string(), json_str("Drinks"))])
                .collect(),
        ),
        list(c.collection.iter().map(|k| (k.id.clone(), json_str(&k.name))).collect()),
        list(c.question.iter().map(|q| (q.id(), json_str(&q.ask))).collect()),
        list(looks.map(|p| (p.id().to_string(), format!("[{},{}]", json_str(&p.name), json_str(&p.file)))).collect()),
    )
}

/// The page the salon's printed QR codes open.
#[derive(Template)]
#[template(path = "qr-code.html")]
struct QrCodePage<'a> {
    s: &'a Salon,
    version: &'a str,
}

#[derive(Template)]
#[template(path = "privacy-policy.html")]
struct PrivacyPage<'a> {
    c: &'a Content,
    json_ld: &'a str,
    theme_json: &'a str,
    version: &'a str,
}

#[derive(Template)]
#[template(path = "terms-of-service.html")]
struct TermsPage<'a> {
    c: &'a Content,
    json_ld: &'a str,
    theme_json: &'a str,
    version: &'a str,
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

/// Replaces "{Gel-X short}" with that menu item's cash price.
fn fill_prices(text: &str, menu: &[MenuCategory]) -> Result<String, String> {
    let mut out = String::new();
    let mut rest = text;
    while let Some((before, after)) = rest.split_once('{') {
        let (name, tail) = after.split_once('}').ok_or("a { needs a closing }")?;
        let item = menu
            .iter()
            .flat_map(|cat| &cat.items)
            .find(|item| item.name == name)
            .ok_or(format!("\"{name}\" is not in the menu"))?;
        let price = item.price.as_deref().ok_or(format!("\"{name}\" has no price"))?;
        let (amount, _) = parse_price(price)?;
        out += before;
        out += &format_money(amount, amount.fract() != 0.0, false);
        rest = tail;
    }
    Ok(out + rest)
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

/// Whether the text is a date written like "2026-12-25".
fn is_date(s: &str) -> bool {
    let parts: Vec<&str> = s.split('-').collect();
    let number = |i: usize, len: usize| {
        parts.get(i).filter(|p| p.len() == len && p.bytes().all(|b| b.is_ascii_digit())).and_then(|p| p.parse::<u32>().ok())
    };
    parts.len() == 3
        && number(0, 4).is_some()
        && number(1, 2).is_some_and(|m| (1..=12).contains(&m))
        && number(2, 2).is_some_and(|d| (1..=31).contains(&d))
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
fn build_json_ld(c: &Content) -> Result<String, String> {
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
    let towns: Vec<String> = std::iter::once(city)
        .chain(s.cities.iter().chain(&s.neighbors).map(String::as_str))
        .map(|town| format!(r#"{{"@type":"City","name":{}}}"#, json_str(&format!("{town}, {region}"))))
        .collect();
    // Opening and closing at 00:00 is how search engines are told "closed all day".
    let closed: Vec<String> = c
        .closed
        .iter()
        .map(|d| {
            let date = json_str(&d.date);
            format!(
                r#"{{"@type":"OpeningHoursSpecification","validFrom":{date},"validThrough":{date},"opens":"00:00","closes":"00:00"}}"#
            )
        })
        .collect();
    Ok(format!(
        r#"{{"@context":"https://schema.org","@type":"NailSalon","name":{},"url":{},"image":{},"logo":{},"priceRange":{},"hasMap":{},"areaServed":[{}],"geo":{{"@type":"GeoCoordinates","latitude":{},"longitude":{}}},"telephone":{},"email":{},"address":{{"@type":"PostalAddress","streetAddress":{},"addressLocality":{},"addressRegion":{},"postalCode":{},"addressCountry":"US"}},"openingHoursSpecification":[{}],"specialOpeningHoursSpecification":[{}],"sameAs":[{},{},{}]{}}}"#,
        json_str(&s.name),
        json_str(&s.site_url),
        json_str(&format!("{}/assets/salon-interior.jpg", s.site_url)),
        json_str(&format!("{}/assets/logo.png", s.site_url)),
        json_str(&s.price_range),
        json_str(&s.maps_url),
        towns.join(","),
        s.location.0,
        s.location.1,
        json_str(&s.phone_tel),
        json_str(&s.email),
        json_str(street),
        json_str(city),
        json_str(region),
        json_str(zip),
        hours.join(","),
        closed.join(","),
        json_str(&s.facebook),
        json_str(&s.instagram),
        json_str(&s.yelp),
        assistants::json_ld_fields(c)?,
    ))
}

/// A short fingerprint of the styles and scripts. Browsers and Cloudflare keep
/// those files for hours, so without it a new page can run with old styles.
fn code_version(dir: &Path) -> io::Result<String> {
    let mut files: Vec<_> = fs::read_dir(dir)?
        .map(|e| e.map(|e| e.path()))
        .collect::<io::Result<_>>()?;
    files.retain(|p| p.extension().is_some_and(|e| e == "css" || e == "js"));
    files.sort();
    // FNV-1a
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for file in files {
        for byte in fs::read(file)? {
            hash = (hash ^ u64::from(byte)).wrapping_mul(0x0100_0000_01b3);
        }
    }
    Ok(format!("{hash:016x}"))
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
    let mut c: Content = toml::from_str(&raw).map_err(|e| format!("content/salon.toml: {e}"))?;
    let fee = c.salon.card_fee_percent;

    let menu = c
        .menu
        .iter()
        .map(|cat| {
            let rows = cat
                .items
                .iter()
                .map(|item| {
                    let (cash, card) = match &item.price {
                        Some(price) => {
                            let (cash, plus) = parse_price(price)
                                .map_err(|e| format!("{} / {}: {e}", cat.name, item.name))?;
                            (
                                format_money(cash, cash.fract() != 0.0, plus),
                                format_money(card_price(cash, fee), true, plus),
                            )
                        }
                        None => Default::default(),
                    };
                    Ok(PriceRow { name: &item.name, text: item.text.as_deref(), cash, card })
                })
                .collect::<Result<Vec<_>, String>>()?;
            Ok(PricedCategory { id: &cat.id, name: &cat.name, title: cat.title.as_deref().unwrap_or(&cat.name), intro: cat.intro.as_deref(), rows })
        })
        .collect::<Result<Vec<_>, String>>()?;

    for d in &c.closed {
        if !is_date(&d.date) {
            return Err(format!("content/salon.toml: closed date \"{}\" should look like 2026-12-25", d.date));
        }
    }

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

    let raw = fs::read_to_string("content/seasons.toml")
        .map_err(|e| format!("reading content/seasons.toml: {e}"))?;
    let theme = seasons::Seasons::parse(&raw)?;

    c.question.retain(|q| !q.answer.trim().is_empty());
    for q in &mut c.question {
        q.answer = fill_prices(&q.answer, &c.menu)
            .map_err(|e| format!("content/salon.toml: question \"{}\": {e}", q.ask))?;
    }

    for p in c.gallery.iter().chain(c.ideas.iter().flat_map(|s| &s.look)) {
        seasons::hex_color(&p.shade).map_err(|e| format!("content/salon.toml: {}: {e}", p.file))?;
        if !Path::new("static/assets/gallery").join(&p.file).exists() {
            return Err(format!("content/salon.toml: {} is not in static/assets/gallery/", p.file));
        }
        if p.moment.is_some() != p.story.is_some() {
            return Err(format!("content/salon.toml: {} needs both `moment` and `story`, or neither", p.file));
        }
        if p.groups.is_empty() {
            return Err(format!("content/salon.toml: {} needs at least one collection", p.file));
        }
        if let Some(g) = p.groups.iter().find(|g| !c.collection.iter().any(|k| k.id == **g)) {
            return Err(format!("content/salon.toml: {}: unknown collection \"{g}\"", p.file));
        }
    }
    for k in &c.collection {
        if let Some(w) = k.when.iter().find(|w| !theme.has_id(w)) {
            return Err(format!("content/salon.toml: collection {}: unknown season \"{w}\"", k.id));
        }
    }
    for l in &c.lash_styles {
        if !["classic", "hybrid", "volume"].contains(&l.id.as_str()) {
            return Err(format!(
                "content/salon.toml: lash style \"{}\" should be classic, hybrid or volume",
                l.id
            ));
        }
    }
    if c.lash_styles.is_empty() {
        return Err("content/salon.toml: add at least one [[lash_styles]] entry".into());
    }
    for g in &c.policy {
        if let Some(id) = g.show_with.as_ref().filter(|id| !c.menu.iter().any(|m| &m.id == *id)) {
            return Err(format!("content/salon.toml: policy {}: unknown menu category \"{id}\"", g.id));
        }
    }
    let wax_menu = menu
        .iter()
        .find(|cat| cat.id == "waxing")
        .ok_or("content/salon.toml: the menu needs a category with id = \"waxing\"")?;
    let waxing = c
        .waxing
        .highlights
        .iter()
        .map(|name| {
            wax_menu
                .rows
                .iter()
                .find(|row| row.name == name && !row.cash.is_empty())
                .map(|row| WaxPrice { name: row.name, cash: row.cash.clone() })
                .ok_or(format!(
                    "content/salon.toml: waxing highlight \"{name}\" is not in the waxing menu, or has no price"
                ))
        })
        .collect::<Result<Vec<_>, String>>()?;

    let page = IndexPage {
        menu,
        hours,
        maps_embed_url: format!(
            "https://www.google.com/maps?q={}&output=embed",
            url_encode(&c.salon.maps_embed_query)
        ),
        json_ld: build_json_ld(&c)?,
        waxing,
        theme_json: theme.to_json(json_str),
        version: code_version(Path::new("static")).map_err(|e| format!("reading static/: {e}"))?,
        c: &c,
        intros: false,
        own_page: false,
    };
    let html = page.render().map_err(|e| format!("rendering page: {e}"))?;
    // GitHub Pages serves "qr-code.html" at /qr-code. Printed QR codes and the
    // salon's text messages use these addresses, so keep the names.
    let (s, version) = (&c.salon, page.version.as_str());
    let (json_ld, theme_json) = (page.json_ld.as_str(), page.theme_json.as_str());
    let pages = [
        // The same addresses as on the earlier WordPress site, which search engines know.
        ("services", ServicesPage { c: &c, menu: &page.menu, json_ld, theme_json, version, intros: true }.render()),
        ("gallery", GalleryPage { c: &c, json_ld, theme_json, version }.render()),
        ("about-us", AboutPage { c: &c, json_ld, theme_json, version }.render()),
        (
            "contact-us",
            ContactPage {
                c: &c,
                hours: &page.hours,
                maps_embed_url: &page.maps_embed_url,
                json_ld,
                theme_json,
                version,
                own_page: true,
            }
            .render(),
        ),
        ("qr-code", QrCodePage { s, version }.render()),
        ("insights", InsightsPage { names: count_names(&c), version }.render()),
        ("privacy-policy", PrivacyPage { c: &c, json_ld, theme_json, version }.render()),
        ("terms-of-service", TermsPage { c: &c, json_ld, theme_json, version }.render()),
    ];

    if out_dir.exists() {
        fs::remove_dir_all(out_dir).map_err(|e| format!("clearing {}: {e}", out_dir.display()))?;
    }
    copy_dir(Path::new("static"), out_dir).map_err(|e| format!("copying static/: {e}"))?;
    fs::write(out_dir.join("index.html"), html).map_err(|e| format!("writing index.html: {e}"))?;
    for (name, html) in pages {
        let html = html.map_err(|e| format!("rendering {name}: {e}"))?;
        fs::write(out_dir.join(format!("{name}.html")), html)
            .map_err(|e| format!("writing {name}.html: {e}"))?;
    }
    // Search engine files.
    let base = c.salon.site_url.trim_end_matches('/');
    fs::write(
        out_dir.join("robots.txt"),
        format!("User-agent: *\nAllow: /\nSitemap: {base}/sitemap.xml\n"),
    )
    .map_err(|e| format!("writing robots.txt: {e}"))?;
    let urls: String = ["", "services", "gallery", "about-us", "contact-us", "privacy-policy", "terms-of-service"]
        .iter()
        .map(|path| format!("  <url><loc>{base}/{path}</loc></url>\n"))
        .collect();
    fs::write(
        out_dir.join("sitemap.xml"),
        format!("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n{urls}</urlset>\n"),
    )
    .map_err(|e| format!("writing sitemap.xml: {e}"))?;
    // Files for AI assistants.
    fs::write(out_dir.join("llms.txt"), assistants::llms_txt(&c)?)
        .map_err(|e| format!("writing llms.txt: {e}"))?;
    let well_known = out_dir.join(".well-known");
    fs::create_dir_all(&well_known)
        .and_then(|()| fs::write(well_known.join("poppy.json"), assistants::poppy_json(&c)))
        .map_err(|e| format!("writing .well-known/poppy.json: {e}"))?;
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
    fn checks_closed_dates() {
        assert!(is_date("2026-12-25"));
        for bad in ["12/25/2026", "2026-13-01", "2026-12-32", "2026-1-1", "2026-12-25-1", ""] {
            assert!(!is_date(bad), "{bad:?}");
        }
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
        assert!(html.contains("Book this look") && html.contains("for inspiration"));
        assert!(html.contains("Book lashes") && html.contains("Book waxing"));
        assert!(html.contains(r#""christmas""#) && html.contains("theme-data") && html.contains("hero-fx"));
        assert!(html.contains("hero-pour") && html.contains(r##""color":"#a30d2d""##) && html.contains(r##"data-shade="#0b7463""##));
        assert!(dir.join("pour.js").exists());
        let version = code_version(Path::new("static")).unwrap();
        for file in ["styles.css", "pour.js", "script.js", "count.js", "gallery.js"] {
            assert!(html.contains(&format!("\"{file}?v={version}\"")), "{file} needs a version");
        }
        assert!(html.contains(r#"data-filter="christmas""#) && html.contains(r#"id="look-nails-34""#));
        assert!(dir.join("assets/gallery/nails-34.jpg").exists() && dir.join("gallery.js").exists());
        // Addresses that printed QR codes and text messages point to.
        for (page, text) in [
            ("qr-code", "https://g.page/r/CeSTeqq7XjTXEAI/review"),
            ("privacy-policy", "SMS Opt-In Sharing Policy"),
            ("terms-of-service", "replying STOP"),
        ] {
            let html = fs::read_to_string(dir.join(format!("{page}.html"))).unwrap();
            assert!(html.contains(text) && html.contains(&format!("styles.css?v={version}")), "{page}");
        }
        assert!(html.contains(r#"href="privacy-policy""#) && html.contains(r#"href="terms-of-service""#));
        // Every page but the QR one has the same menu.
        let menu = |page: &str| {
            let sub = fs::read_to_string(dir.join(format!("{page}.html"))).unwrap();
            let nav = sub.split("<nav id=\"site-nav\"").nth(1).unwrap_or_else(|| panic!("{page} has no menu"));
            nav.split("</nav>").next().unwrap().to_string()
        };
        for page in ["services", "gallery", "about-us", "contact-us", "privacy-policy", "terms-of-service"] {
            assert_eq!(menu(page), menu("index"), "{page}");
        }
        // Links to /#about still land on the home page's short story.
        assert!(html.contains(r#"<section id="about""#) && html.contains("Read our story"));
        // Pages search engines know from the earlier site.
        let sitemap = fs::read_to_string(dir.join("sitemap.xml")).unwrap();
        for (page, text) in [
            ("services", "<h1 class=\"section-title center\">Nails, lashes and waxing in Aubrey</h1>"),
            ("services", "<h2>Eyelash Extensions</h2>"),
            ("services", "Eyelash extensions are $150 cash"),
            ("services", "Eyelashes · 60 min</span><span class=\"cash\">$150</span>"),
            ("gallery", r#"id="look-nails-34""#),
            ("about-us", "<h1 class=\"section-title\">A nail salon in Aubrey"),
            ("contact-us", "9:30 AM – 7:30 PM"),
            ("contact-us", "We welcome guests from Little Elm, Denton, Frisco,"),
        ] {
            let sub = fs::read_to_string(dir.join(format!("{page}.html"))).unwrap();
            assert!(sub.contains(text), "{page}");
            assert_eq!(sub.matches("<h1").count(), 1, "{page} needs one main heading");
            assert!(sub.contains(&format!(r#"rel="canonical" href="https://theonenailbaraubrey.com/{page}""#)), "{page}");
            assert!(sitemap.contains(&format!("/{page}</loc>")) && html.contains(&format!(r#"href="{page}""#)), "{page}");
        }
        let about = fs::read_to_string(dir.join("about-us.html")).unwrap();
        assert!(about.contains("stars from 1,200+ Google reviews"));
        for link in about.split("href=\"gallery#").skip(1).map(|l| l.split('"').next().unwrap()) {
            assert!(html.contains(&format!(r#"id="{link}""#)), "{link} is not in the gallery");
        }
        // The policy is the last section, and the waxing notes also sit with the waxing prices.
        for page in ["index", "services"] {
            let sub = fs::read_to_string(dir.join(format!("{page}.html"))).unwrap();
            let last = &sub[sub.rfind("<section").unwrap()..];
            assert!(last.contains("Good to know") && last.contains("No refunds are issued."), "{page}");
            assert!(last.contains(r#"id="policy-guarantee""#) && sub.contains(r##"href="#policy-guarantee""##), "{page}");
            assert_eq!(sub.matches("reactions or irritation from waxing").count(), 2, "{page}");
        }
        // The private numbers page: names for what is counted, and out of search engines.
        let insights = fs::read_to_string(dir.join("insights.html")).unwrap();
        assert!(insights.contains("noindex") && !sitemap.contains("insights") && !html.contains("insights"));
        assert!(insights.contains(r#""waxing":"Waxing & Brows""#) && insights.contains(r#""nails-34":["#));
        let services = fs::read_to_string(dir.join("services.html")).unwrap();
        assert!(insights.contains(r#""do-you-take-walk-ins":"Do you take walk-ins?""#));
        assert!(services.contains(r#"data-question="do-you-take-walk-ins""#));
        assert!(fs::read_to_string(dir.join("qr-code.html")).unwrap().contains("count.js?v="));
        // JSON-LD must be valid enough to contain the business type and price range.
        assert!(html.contains(r#""@type":"NailSalon""#) && html.contains(r#""priceRange":"$$""#));
        assert!(html.contains(r#""@type":"ReserveAction""#) && html.contains(r#""minPrice":45,"#));
        // What AI assistants read.
        let llms = fs::read_to_string(dir.join("llms.txt")).unwrap();
        assert!(llms.contains("- Heaven Touch Manicure: $57. ") && llms.contains("- Full set: $45+\n"));
        assert!(llms.contains("assets/gallery/nails-34.jpg") && llms.contains("- Sunday: 11:00 AM to 6:00 PM"));
        // Drinks, with alcohol apart, and services whose price is given on request.
        for page in [&html, &services] {
            let (_, drinks) = page.split_once(r#"id="drinks""#).unwrap();
            let (soft, bar) = drinks.split_once("21+ with ID").unwrap();
            assert!(soft.contains("Vietnamese Ice Coffee") && !soft.contains("Champagne"));
            assert!(bar.contains("Champagne") && bar.contains("Bahama Mama"));
            assert!(page.contains(r#"Chrome / cat eye</span><span class="ask">Ask us</span>"#));
        }
        assert!(llms.contains("- Chrome / cat eye: ask the salon for the price\n") && llms.contains("- Champagne (21+ with ID): "));
        // Common questions show only when answered, with prices from the menu.
        let services = fs::read_to_string(dir.join("services.html")).unwrap();
        for text in [&services, &llms] {
            assert!(text.contains("How much is a Gel-X set in Aubrey?") && text.contains("$70 for short"));
        }
        let raw: Content = toml::from_str(&fs::read_to_string("content/salon.toml").unwrap()).unwrap();
        for q in raw.question.iter().filter(|q| q.answer.is_empty()) {
            assert!(!services.contains(&q.ask) && !llms.contains(&q.ask), "{} has no answer", q.ask);
        }
        assert!(fill_prices("{Not a service}", &raw.menu).is_err());
        assert!(html.contains("stars from 1,200+ Google reviews"));
        // Design ideas are labeled and never listed as the salon's work.
        for page in ["index", "gallery"] {
            let sub = fs::read_to_string(dir.join(format!("{page}.html"))).unwrap();
            assert_eq!(sub.matches("gallery/idea-").count(), 2 * sub.matches(">Design inspiration</span>").count(), "{page}");
        }
        assert!(!llms.contains("idea-") && !html.contains("theonenailbaraubrey.com/assets/gallery/idea-"));
        let poppy = fs::read_to_string(dir.join(".well-known/poppy.json")).unwrap();
        assert!(poppy.contains(r#""domain": "theonenailbaraubrey.com""#) && poppy.contains(r#""web": {}"#));
    }

    /// Every pattern used in seasons.toml must exist in web/nail-art.js.
    #[test]
    fn season_patterns_exist() {
        let js = fs::read_to_string("web/nail-art.js").unwrap();
        let body = &js[js.find("const PATTERNS = {").unwrap()..];
        let known: Vec<String> = body
            .lines()
            .filter_map(|l| {
                let l = l.strip_prefix("  ")?;
                if l.starts_with(' ') {
                    return None;
                }
                let name = l.split('(').next()?.trim_matches('\'');
                (l.contains("(g") && !name.is_empty()).then(|| name.to_string())
            })
            .collect();
        assert!(known.contains(&"candy".to_string()) && known.contains(&"spooky-glitter".to_string()));
        let theme = seasons::Seasons::parse(&fs::read_to_string("content/seasons.toml").unwrap()).unwrap();
        for d in &theme.design {
            for f in &d.fingers {
                let name = f.split(':').next().unwrap();
                assert!(known.iter().any(|k| k == name), "design {}: unknown pattern {name}", d.id);
            }
        }
    }

    #[test]
    fn season_file_errors_are_clear() {
        let base = fs::read_to_string("content/seasons.toml").unwrap();
        let missing = base.replace("months = [6, 7, 8]", "months = [6, 7]");
        assert!(seasons::Seasons::parse(&missing).err().unwrap().contains("month 8"));
        let typo = base.replace("\"maple-leaves\", \"tortoiseshell\"", "\"maple-leaf\", \"tortoiseshell\"");
        assert!(seasons::Seasons::parse(&typo).err().unwrap().contains("maple-leaf"));
        let date = base.replace("end = \"11-02\"", "end = \"11-31\"");
        assert!(seasons::Seasons::parse(&date).err().unwrap().contains("11-31"));
        let shade = base.replace("#12503f", "pine green");
        assert!(seasons::Seasons::parse(&shade).err().unwrap().contains("pine green"));
    }
}
