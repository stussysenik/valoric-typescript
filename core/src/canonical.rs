//! Canonical JSON serialization and SHA-256 hashing.
//! Grounded in RFC 8785, with no external dependencies for target compatibility.

use std::collections::BTreeMap;
use std::str::FromStr;

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Json {
    Null,
    Bool(bool),
    Int(i64),
    String(String),
    Array(Vec<Json>),
    Object(BTreeMap<String, Json>),
}

/// Serialize a Json enum value into a canonical RFC 8785 string.
#[must_use]
pub fn serialize(json: &Json) -> String {
    let mut out = String::new();
    write_canonical(json, &mut out);
    out
}

fn write_canonical(json: &Json, out: &mut String) {
    match json {
        Json::Null => out.push_str("null"),
        Json::Bool(b) => out.push_str(if *b { "true" } else { "false" }),
        Json::Int(i) => out.push_str(&i.to_string()),
        Json::String(s) => {
            out.push('"');
            for c in s.chars() {
                match c {
                    '"' => out.push_str("\\\""),
                    '\\' => out.push_str("\\\\"),
                    '\n' => out.push_str("\\n"),
                    '\r' => out.push_str("\\r"),
                    '\t' => out.push_str("\\t"),
                    _ if c.is_control() => {
                        out.push_str(&format!("\\u{:04x}", c as u32));
                    }
                    _ => out.push(c),
                }
            }
            out.push('"');
        }
        Json::Array(arr) => {
            out.push('[');
            for (i, val) in arr.iter().enumerate() {
                if i > 0 {
                    out.push(',');
                }
                write_canonical(val, out);
            }
            out.push(']');
        }
        Json::Object(obj) => {
            out.push('{');
            for (i, (key, val)) in obj.iter().enumerate() {
                if i > 0 {
                    out.push(',');
                }
                write_canonical(&Json::String(key.clone()), out);
                out.push(':');
                write_canonical(val, out);
            }
            out.push('}');
        }
    }
}

/// Pure Rust implementation of SHA-256 with no external dependencies.
#[must_use]
pub fn sha256(data: &[u8]) -> String {
    let mut h = [
        0x6a09e667_u32, 0xbb67ae85_u32, 0x3c6ef372_u32, 0xa54ff53a_u32,
        0x510e527f_u32, 0x9b05688c_u32, 0x1f83d9ab_u32, 0x5be0cd19_u32,
    ];

    let mut padded = data.to_vec();
    let original_bit_len = (data.len() as u64) * 8;
    padded.push(0x80);
    while !((padded.len() + 8).is_multiple_of(64)) {
        padded.push(0x00);
    }
    padded.extend_from_slice(&original_bit_len.to_be_bytes());

    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];

    for chunk in padded.chunks_exact(64) {
        let mut w = [0_u32; 64];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([
                chunk[i * 4], chunk[i * 4 + 1], chunk[i * 4 + 2], chunk[i * 4 + 3]
            ]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
        }

        let mut a = h[0];
        let mut b = h[1];
        let mut c = h[2];
        let mut d = h[3];
        let mut e = h[4];
        let mut f = h[5];
        let mut g = h[6];
        let mut h_val = h[7];

        for i in 0..64 {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ (!e & g);
            let temp1 = h_val
                .wrapping_add(s1)
                .wrapping_add(ch)
                .wrapping_add(K[i])
                .wrapping_add(w[i]);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let temp2 = s0.wrapping_add(maj);

            h_val = g;
            g = f;
            f = e;
            e = d.wrapping_add(temp1);
            d = c;
            c = b;
            b = a;
            a = temp1.wrapping_add(temp2);
        }

        h[0] = h[0].wrapping_add(a);
        h[1] = h[1].wrapping_add(b);
        h[2] = h[2].wrapping_add(c);
        h[3] = h[3].wrapping_add(d);
        h[4] = h[4].wrapping_add(e);
        h[5] = h[5].wrapping_add(f);
        h[6] = h[6].wrapping_add(g);
        h[7] = h[7].wrapping_add(h_val);
    }

    let mut out = String::with_capacity(64);
    for val in h {
        out.push_str(&format!("{val:08x}"));
    }
    out
}

use crate::event::{Event, Kind, Payload, Writer};

impl Event {
    /// Convert an Event into a canonical Json representation.
    #[must_use]
    pub fn to_json(&self) -> Json {
        let mut map = BTreeMap::new();
        map.insert("seq".to_owned(), Json::Int(self.seq as i64));
        map.insert("t".to_owned(), Json::Int(self.t as i64));
        map.insert("w".to_owned(), Json::String(self.w.as_str().to_owned()));
        map.insert("kind".to_owned(), Json::String(self.kind.as_str().to_owned()));
        map.insert("payload".to_owned(), self.payload.to_json());
        Json::Object(map)
    }

    /// Parse an Event from a Json representation.
    pub fn from_json(json: &Json) -> Result<Self, String> {
        let map = match json {
            Json::Object(m) => m,
            _ => return Err("Expected event to be an object".to_owned()),
        };

        let seq = match map.get("seq") {
            Some(Json::Int(i)) => *i as u64,
            _ => return Err("Missing or invalid 'seq'".to_owned()),
        };

        let t = match map.get("t") {
            Some(Json::Int(i)) => *i as u64,
            _ => return Err("Missing or invalid 't'".to_owned()),
        };

        let w_str = match map.get("w") {
            Some(Json::String(s)) => s,
            _ => return Err("Missing or invalid 'w'".to_owned()),
        };
        let w = Writer::from_str(w_str)?;

        let kind_str = match map.get("kind") {
            Some(Json::String(s)) => s,
            _ => return Err("Missing or invalid 'kind'".to_owned()),
        };
        let kind = Kind::from_str(kind_str)?;

        let payload_json = match map.get("payload") {
            Some(payload) => payload,
            _ => return Err("Missing 'payload'".to_owned()),
        };
        let payload = Payload::from_json(payload_json)?;
        payload.check(kind)?;

        Ok(Self { seq, t, w, kind, payload })
    }
}

impl Payload {
    /// Convert a Payload into a Json representation.
    #[must_use]
    pub fn to_json(&self) -> Json {
        let mut map = BTreeMap::new();
        map.insert("path".to_owned(), Json::String(self.path.clone()));
        
        let mut fields_map = BTreeMap::new();
        for (k, v) in &self.fields {
            fields_map.insert(k.clone(), match v {
                Some(val) => Json::Int(*val),
                None => Json::Null,
            });
        }
        map.insert("fields".to_owned(), Json::Object(fields_map));
        Json::Object(map)
    }

    /// Parse a Payload from a Json representation. Accepts integers (a value)
    /// and nulls (an absence); the kind law is checked by `Payload::check`.
    pub fn from_json(json: &Json) -> Result<Self, String> {
        let map = match json {
            Json::Object(m) => m,
            _ => return Err("Expected payload to be an object".to_owned()),
        };

        let path = match map.get("path") {
            Some(Json::String(s)) => s.clone(),
            _ => return Err("Missing or invalid 'path'".to_owned()),
        };

        let fields_map = match map.get("fields") {
            Some(Json::Object(m)) => m,
            _ => return Err("Missing or invalid 'fields'".to_owned()),
        };

        let mut fields = BTreeMap::new();
        for (k, v) in fields_map {
            match v {
                Json::Int(val) => {
                    fields.insert(k.clone(), Some(*val));
                }
                Json::Null => {
                    fields.insert(k.clone(), None);
                }
                _ => return Err(format!("Field '{k}' must be an integer or null")),
            }
        }

        Ok(Self { path, fields })
    }
}

impl std::str::FromStr for Writer {
    type Err = String;

    /// Parse a Writer from its wire string representation.
    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "human" => Ok(Self::Human),
            "golem" => Ok(Self::Golem),
            "import" => Ok(Self::Import),
            _ => Err(format!("Unknown writer: {s}")),
        }
    }
}

impl std::str::FromStr for Kind {
    type Err = String;

    /// Parse a Kind from its wire string representation.
    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "set" => Ok(Self::Set),
            "mark_open" => Ok(Self::MarkOpen),
            "mark_close" => Ok(Self::MarkClose),
            "remove" => Ok(Self::Remove),
            _ => Err(format!("Unknown kind: {s}")),
        }
    }
}

/// Maximum JSON nesting depth the parser accepts (a nested_object of 127
/// levels — 128 containers). The parser is recursive; without a cap a
/// hostile document could overflow the stack (a SIGSEGV is not unwindable
/// and refuses by no name — hostile.rs, the boundary gate). No legitimate
/// Valoric document nests deeper than a few levels (state: path -> fields ->
/// value), so this is generous by an order of magnitude. Refused by name,
/// beyond the cap.
const MAX_PARSE_DEPTH: usize = 128;

/// Parse a canonical JSON string into a Json enum.
pub fn parse(s: &str) -> Result<Json, String> {
    let mut chars = s.chars().peekable();
    skip_whitespace(&mut chars);
    let json = parse_value(&mut chars, 0)?;
    skip_whitespace(&mut chars);
    if chars.peek().is_some() {
        return Err("Unexpected trailing characters".to_owned());
    }
    Ok(json)
}

fn skip_whitespace(chars: &mut std::iter::Peekable<std::str::Chars>) {
    while let Some(&c) = chars.peek() {
        if c.is_ascii_whitespace() {
            chars.next();
        } else {
            break;
        }
    }
}

fn parse_value(chars: &mut std::iter::Peekable<std::str::Chars>, depth: usize) -> Result<Json, String> {
    if depth > MAX_PARSE_DEPTH {
        return Err(format!("JSON nesting exceeds depth {MAX_PARSE_DEPTH}"));
    }
    skip_whitespace(chars);
    match chars.peek() {
        Some('{') => parse_object(chars, depth + 1),
        Some('[') => parse_array(chars, depth + 1),
        Some('"') => parse_string(chars),
        Some('n') => parse_null(chars),
        Some('t') | Some('f') => parse_bool(chars),
        Some('-') | Some('0'..='9') => parse_number(chars),
        Some(&c) => Err(format!("Unexpected character: '{c}'")),
        None => Err("Unexpected end of input".to_owned()),
    }
}

fn parse_null(chars: &mut std::iter::Peekable<std::str::Chars>) -> Result<Json, String> {
    for expected in ['n', 'u', 'l', 'l'] {
        if chars.next() != Some(expected) {
            return Err("Expected null".to_owned());
        }
    }
    Ok(Json::Null)
}

fn parse_bool(chars: &mut std::iter::Peekable<std::str::Chars>) -> Result<Json, String> {
    match chars.peek() {
        Some('t') => {
            for expected in ['t', 'r', 'u', 'e'] {
                if chars.next() != Some(expected) {
                    return Err("Expected true".to_owned());
                }
            }
            Ok(Json::Bool(true))
        }
        Some('f') => {
            for expected in ['f', 'a', 'l', 's', 'e'] {
                if chars.next() != Some(expected) {
                    return Err("Expected false".to_owned());
                }
            }
            Ok(Json::Bool(false))
        }
        _ => Err("Expected boolean".to_owned()),
    }
}

fn parse_number(chars: &mut std::iter::Peekable<std::str::Chars>) -> Result<Json, String> {
    let mut num_str = String::new();
    if chars.peek() == Some(&'-') {
        num_str.push(chars.next().unwrap());
    }
    let mut has_digits = false;
    while let Some(&c) = chars.peek() {
        if c.is_ascii_digit() {
            num_str.push(chars.next().unwrap());
            has_digits = true;
        } else if c == '.' || c == 'e' || c == 'E' {
            return Err("Floats are rejected".to_owned());
        } else {
            break;
        }
    }
    if !has_digits {
        return Err("Expected digits".to_owned());
    }
    let val = num_str.parse::<i64>().map_err(|e| e.to_string())?;
    Ok(Json::Int(val))
}

fn parse_string(chars: &mut std::iter::Peekable<std::str::Chars>) -> Result<Json, String> {
    if chars.next() != Some('"') {
        return Err("Expected string to start with quote".to_owned());
    }
    let mut s = String::new();
    while let Some(c) = chars.next() {
        match c {
            '"' => return Ok(Json::String(s)),
            '\\' => {
                match chars.next() {
                    Some('"') => s.push('"'),
                    Some('\\') => s.push('\\'),
                    Some('/') => s.push('/'),
                    Some('b') => s.push('\x08'),
                    Some('f') => s.push('\x0c'),
                    Some('n') => s.push('\n'),
                    Some('r') => s.push('\r'),
                    Some('t') => s.push('\t'),
                    Some('u') => {
                        let mut hex = String::new();
                        for _ in 0..4 {
                            if let Some(hc) = chars.next() {
                                hex.push(hc);
                            } else {
                                return Err("Truncated escape".to_owned());
                            }
                        }
                        let code = u32::from_str_radix(&hex, 16).map_err(|e| e.to_string())?;
                        let decoded = char::from_u32(code).ok_or("Invalid unicode")?;
                        s.push(decoded);
                    }
                    _ => return Err("Invalid escape".to_owned()),
                }
            }
            _ => s.push(c),
        }
    }
    Err("Unclosed string".to_owned())
}

fn parse_array(chars: &mut std::iter::Peekable<std::str::Chars>, depth: usize) -> Result<Json, String> {
    if chars.next() != Some('[') {
        return Err("Expected array start".to_owned());
    }
    skip_whitespace(chars);
    if chars.peek() == Some(&']') {
        chars.next();
        return Ok(Json::Array(Vec::new()));
    }
    let mut arr = Vec::new();
    loop {
        let val = parse_value(chars, depth)?;
        arr.push(val);
        skip_whitespace(chars);
        match chars.next() {
            Some(']') => break,
            Some(',') => skip_whitespace(chars),
            _ => return Err("Expected ',' or ']'".to_owned()),
        }
    }
    Ok(Json::Array(arr))
}

fn parse_object(chars: &mut std::iter::Peekable<std::str::Chars>, depth: usize) -> Result<Json, String> {
    if chars.next() != Some('{') {
        return Err("Expected object start".to_owned());
    }
    skip_whitespace(chars);
    if chars.peek() == Some(&'}') {
        chars.next();
        return Ok(Json::Object(BTreeMap::new()));
    }
    let mut map = BTreeMap::new();
    loop {
        skip_whitespace(chars);
        let key_json = parse_value(chars, depth)?;
        let key = match key_json {
            Json::String(s) => s,
            _ => return Err("Keys must be strings".to_owned()),
        };
        skip_whitespace(chars);
        if chars.next() != Some(':') {
            return Err("Expected ':'".to_owned());
        }
        let val = parse_value(chars, depth)?;
        map.insert(key, val);
        skip_whitespace(chars);
        match chars.next() {
            Some('}') => break,
            Some(',') => skip_whitespace(chars),
            _ => return Err("Expected ',' or '}'".to_owned()),
        }
    }
    Ok(Json::Object(map))
}

/// Serialize a list of events into a canonical string (NDJSON).
#[must_use]
pub fn serialize_log(events: &[Event]) -> String {
    let mut out = String::new();
    for event in events {
        let json = event.to_json();
        out.push_str(&serialize(&json));
        out.push('\n');
    }
    out
}

/// Parse a log string (NDJSON) into a vector of Events.
///
/// The TOLERANT parse — the store's reopen path. A torn tail (a final line
/// without a trailing newline that does not parse) is a crash artifact and is
/// skipped; a corrupt complete line stops the read at the last valid event.
/// The strict seam is `parse_log_strict` (the fold and the load path, where
/// silent truncation would lose post-corruption history without a name).
#[must_use]
pub fn parse_log(s: &str) -> Vec<Event> {
    let mut events = Vec::new();
    for line in s.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        match parse(trimmed).and_then(|json| Event::from_json(&json)) {
            Ok(event) => {
                events.push(event);
            }
            Err(_) => {
                break;
            }
        }
    }
    events
}

/// Strict log parse: the boundary contract of the fold seam, the same law as
/// `durable::parse_records`. A final unterminated line is the durable store's
/// torn tail (DOCS/FORMAT.md §1) and is skipped ONLY when it does not parse —
/// a parseable final line is a complete record whose terminator was never
/// written, and it is kept. A corrupt COMPLETE line refuses by name with a
/// byte offset — silent mid-log truncation would lose post-corruption history
/// without a name. The tolerant `parse_log` stays for the store's reopen
/// path; the fold is a read the user sees.
pub fn parse_log_strict(s: &str) -> Result<Vec<Event>, String> {
    let mut events = Vec::new();
    let bytes = s.as_bytes();
    let mut i = 0usize;
    while i < bytes.len() {
        let nl = bytes[i..].iter().position(|b| *b == b'\n');
        let (chunk, next) = match nl {
            Some(pos) => (&bytes[i..i + pos], i + pos + 1),
            None => (&bytes[i..], bytes.len()),
        };
        let trimmed = std::str::from_utf8(chunk)
            .map_err(|e| format!("line at byte {i}: {e}"))?
            .trim();
        if !trimmed.is_empty() {
            match parse(trimmed).and_then(|json| Event::from_json(&json)) {
                Ok(event) => {
                    events.push(event);
                }
                Err(_) if next >= bytes.len() && !s.ends_with('\n') => {
                    // The final unterminated line did not parse — a torn tail,
                    // the durable store's crash artifact. Skip it.
                    break;
                }
                Err(e) => return Err(format!("line at byte {i}: {e}")),
            }
        }
        i = next;
    }
    Ok(events)
}
