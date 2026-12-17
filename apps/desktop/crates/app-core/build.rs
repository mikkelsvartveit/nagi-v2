use std::env;
use std::fs;
use std::path::PathBuf;

use serde_json::{Map, Value};

fn normalize_31_to_30(val: &mut Value) {
    match val {
        Value::Object(map) => {
            if let Some(Value::String(ver)) = map.get("openapi") {
                if ver.starts_with("3.1.") {
                    map.insert("openapi".to_string(), Value::String("3.0.3".to_string()));
                }
            }
            // Convert OpenAPI 3.1 `type: ["T", "null"]` to 3.0 `type: "T", nullable: true`.
            if let Some(Value::Array(types)) = map.get("type").cloned() {
                let mut non_null: Vec<String> = Vec::new();
                let mut has_null = false;
                for item in types {
                    if let Value::String(s) = item {
                        if s == "null" {
                            has_null = true;
                        } else {
                            non_null.push(s);
                        }
                    }
                }
                if non_null.len() == 1 && has_null {
                    map.insert("type".to_string(), Value::String(non_null.remove(0)));
                    map.insert("nullable".to_string(), Value::Bool(true));
                }
            }
            // Convert `anyOf: [{ $ref: ... }, { type: "null" }]` or `{ type: ... }` + `{ type: "null" }`.
            if let Some(Value::Array(any_of)) = map.get("anyOf").cloned() {
                let mut non_null: Vec<Value> = Vec::new();
                let mut has_null = false;
                for item in any_of {
                    if item.as_object().and_then(|o| o.get("type")).and_then(|v| v.as_str()) == Some("null") {
                        has_null = true;
                    } else {
                        non_null.push(item);
                    }
                }
                if has_null && non_null.len() == 1 {
                    let mut inner = non_null.remove(0);
                    normalize_31_to_30(&mut inner);
                    map.remove("anyOf");
                    if let Value::Object(inner_map) = inner {
                        if inner_map.contains_key("$ref") {
                            let mut wrapper = Map::new();
                            wrapper.insert("allOf".to_string(), Value::Array(vec![Value::Object(inner_map)]));
                            wrapper.insert("nullable".to_string(), Value::Bool(true));
                            for (k, v) in wrapper {
                                map.insert(k, v);
                            }
                        } else {
                            for (k, v) in inner_map {
                                map.insert(k, v);
                            }
                            map.insert("nullable".to_string(), Value::Bool(true));
                        }
                    }
                }
            }
            // Strip 3.1-only keywords unsupported by openapiv3 2.x and string length/pattern
            // bounds so progenitor emits ergonomic `String`/`&str` instead of per-field newtypes.
            map.remove("webhooks");
            map.remove("$schema");
            map.remove("propertyNames");
            map.remove("minLength");
            map.remove("maxLength");
            map.remove("pattern");
            map.remove("maxItems");

            for v in map.values_mut() {
                normalize_31_to_30(v);
            }
        }
        Value::Array(items) => {
            for item in items {
                normalize_31_to_30(item);
            }
        }
        _ => {}
    }
}

fn main() {
    let manifest_dir = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap());
    let spec_path = manifest_dir.join("../../../../packages/api-spec/openapi.json");
    println!("cargo:rerun-if-changed={}", spec_path.display());

    let raw = fs::read_to_string(&spec_path)
        .unwrap_or_else(|e| panic!("failed to read {}: {e}", spec_path.display()));
    let mut json: Value = serde_json::from_str(&raw).expect("valid JSON in openapi.json");
    normalize_31_to_30(&mut json);

    let spec: openapiv3::OpenAPI =
        serde_json::from_value(json).expect("normalized OpenAPI 3.0 spec");

    let mut generator = progenitor::Generator::default();
    let tokens = generator
        .generate_tokens(&spec)
        .expect("progenitor code generation");
    let ast = syn::parse2(tokens).expect("parse generated Rust AST");
    let content = prettyplease::unparse(&ast);

    let out_dir = PathBuf::from(env::var("OUT_DIR").unwrap());
    fs::write(out_dir.join("nagi_api.rs"), content).expect("write generated client");
}
