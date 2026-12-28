//! Files and data that AI assistants (Muse, ChatGPT, Claude, Google) read when a
//! customer asks them about the salon: `llms.txt`, `.well-known/poppy.json`, and
//! the menu and photos inside the page's schema.org data.
//!
//! Everything comes from `content/salon.toml`, so it always matches the page.

use crate::{display_time, format_money, json_str, parse_price, Content};

fn base(c: &Content) -> &str {
    c.salon.site_url.trim_end_matches('/')
}

/// "45+" -> "$45+", "57" -> "$57"
fn cash(price: &str) -> Result<String, String> {
    let (amount, plus) = parse_price(price)?;
    Ok(format_money(amount, amount.fract() != 0.0, plus))
}

/// The menu, booking link and gallery as extra fields for the schema.org NailSalon
/// object. Starts with a comma, ready to go after the last field.
pub fn json_ld_fields(c: &Content) -> Result<String, String> {
    let catalogs = c
        .menu
        .iter()
        .map(|cat| {
            let offers = cat
                .items
                .iter()
                .map(|item| {
                    let price = match &item.price {
                        Some(price) => {
                            let (amount, starts_at) = parse_price(price)?;
                            // "45+" is a starting price, so it is a minimum, not the price.
                            let field = if starts_at { "minPrice" } else { "price" };
                            format!(r#","priceSpecification":{{"@type":"PriceSpecification","{field}":{amount},"priceCurrency":"USD"}}"#)
                        }
                        None => String::new(),
                    };
                    let text = item
                        .text
                        .as_deref()
                        .map(|t| format!(r#","description":{}"#, json_str(t)))
                        .unwrap_or_default();
                    Ok(format!(
                        r#"{{"@type":"Offer","itemOffered":{{"@type":"Service","name":{}{text}}}{price}}}"#,
                        json_str(&item.name)
                    ))
                })
                .collect::<Result<Vec<_>, String>>()?;
            Ok(format!(
                r#"{{"@type":"OfferCatalog","name":{},"itemListElement":[{}]}}"#,
                json_str(&cat.name),
                offers.join(",")
            ))
        })
        .collect::<Result<Vec<_>, String>>()?;
    let photos: Vec<String> = c
        .gallery
        .iter()
        .map(|p| {
            format!(
                r#"{{"@type":"ImageObject","name":{},"description":{},"contentUrl":{}}}"#,
                json_str(&p.name),
                json_str(&p.alt),
                json_str(&format!("{}/assets/gallery/{}", base(c), p.file))
            )
        })
        .collect();
    Ok(format!(
        r#","potentialAction":{{"@type":"ReserveAction","target":{{"@type":"EntryPoint","urlTemplate":{}}}}},"hasOfferCatalog":{{"@type":"OfferCatalog","name":"Services and cash prices","itemListElement":[{}]}},"photo":[{}]"#,
        json_str(&c.salon.booking_url),
        catalogs.join(","),
        photos.join(",")
    ))
}

/// Discovery file of the Personal Agent Protocol 1.0 (personalagentprotocol.org).
/// The salon has no sign-in and no API, so it only says who this is and that the
/// website is the way in. `domain` must be the host that serves the file.
pub fn poppy_json(c: &Content) -> String {
    let domain = base(c).trim_start_matches("https://");
    format!(
        "{{\n  \"protocol_version\": \"1.0\",\n  \"organization\": {{\n    \"name\": {},\n    \"domain\": {},\n    \"logo_uri\": {}\n  }},\n  \"web\": {{}}\n}}\n",
        json_str(&c.salon.name),
        json_str(domain),
        json_str(&format!("{}/assets/logo.png", base(c))),
    )
}

/// "Wedding, French & ombré": the names of the photo's groups.
fn groups(c: &Content, p: &crate::Photo) -> String {
    let names: Vec<&str> =
        c.collection.iter().filter(|k| p.groups.contains(&k.id)).map(|k| k.name.as_str()).collect();
    names.join(", ")
}

/// A plain-text summary of the salon: facts, how to book, menu and nail sets.
pub fn llms_txt(c: &Content) -> Result<String, String> {
    let (s, base) = (&c.salon, base(c));
    let mut out = format!(
        "# {}\n\n> {}. Manicures, pedicures, acrylic, Gel-X, dip powder, nail art, lashes and waxing.\n\n\
         - Address: {}, {}\n- Nearby towns: {}\n- Phone: {}\n- Email: {}\n- Map: {}\n- Reviews: {} stars from {} Google reviews ({}), and Yelp ({})\n\n## Hours\n\n",
        s.name, s.tagline, s.street, s.city_line, [&s.cities[..], &s.neighbors].concat().join(", "), s.phone_display, s.email, s.maps_url,
        s.google_rating, s.google_review_count, s.google_reviews_url, s.yelp
    );
    for h in &c.hours {
        out += &format!("- {}: {} to {}\n", h.day, display_time(&h.opens)?, display_time(&h.closes)?);
    }
    for d in &c.closed {
        out += &format!("- {}: closed all day\n", d.date);
    }
    out += "- Holiday hours can differ. Call to check.\n";

    out += &format!(
        "\n## Booking an appointment\n\nBook online: {}\n\n\
         1. Open a service category, choose one or more services, then Continue.\n\
         2. Choose a technician (or keep \"Any Staff\"), a date and a time.\n\
         3. Enter the customer's own name and mobile number. Use the comment box (300 characters) for a nail set they like: its name and photo link from this page.\n\
         4. Check the details with the customer before submitting.\n\n\
         An online booking is a request. It is final once the salon confirms by text or phone call, so the number must be one the customer answers. \
         Lashes are in the Waxing category online. If a service or time isn't offered online, call {}.\n",
        s.booking_url, s.phone_display
    );

    out += &format!(
        "\n## Services and prices\n\nCash prices in US dollars. Paying by card adds {}%. A \"+\" means the price starts there and depends on length or design.\n",
        s.card_fee_percent
    );
    for cat in &c.menu {
        out += &format!("\n### {}\n\n", cat.name);
        for item in &cat.items {
            let price = match &item.price {
                Some(price) => cash(price)?,
                None => "ask the salon for the price".into(),
            };
            out += &format!("- {}: {price}", item.name);
            if let Some(t) = &item.text {
                out += &format!(". {t}");
            }
            out.push('\n');
        }
    }

    out += "\n## Complimentary drinks\n\n";
    for d in &c.drinks {
        let id = if d.alcohol { " (21+ with ID)" } else { "" };
        out += &format!("- {}{id}: {}\n", d.name, d.text);
    }
    out += "\nGift cards are available. Ask at the salon.\n";

    out += "\n## Common questions\n";
    for q in &c.question {
        out += &format!("\n### {}\n\n{}\n", q.ask, q.answer);
    }

    out += &format!(
        "\n## Weddings, proms and groups\n\n\
         - Wedding sets: {base}/gallery#wedding\n- Prom sets: {base}/gallery#prom\n\
         - Coming as a group, such as a bridal party or a birthday? We recommend calling ahead: {}.\n",
        s.phone_display
    );

    out += "\n## Nail sets done at the salon\n\nEach link is a photo. The price depends on length and design.\n\n";
    for p in &c.gallery {
        out += &format!(
            "- [{}]({base}/assets/gallery/{}): {}. Shape: {}. Good for: {}.\n",
            p.name, p.file, p.alt, p.shape, groups(c, p)
        );
    }

    out += "\n## Salon policy\n";
    for group in &c.policy {
        out += &format!("\n### {}\n\n", group.name);
        for p in &group.items {
            out += &format!("- {p}\n");
        }
    }
    Ok(out)
}
