use api::{
    app::router::build_app,
    shared::{
        config::{BuildInfo, Config},
        state::AppState,
    },
};
use axum::{
    body::Body,
    http::{Request, StatusCode, header},
};
use http_body_util::BodyExt;
use tower::ServiceExt;

fn get_app_state_mock() -> AppState {
    let build_info = BuildInfo {
        service: String::from("api"),
        version: String::from("0.1.0"),
        commit: String::from("sha12345"),
        built_at: String::from("2026-12-29T14:10:55Z"),
    };

    let config = std::sync::Arc::new(Config {
        host: String::from("127.0.0.1"),
        port: 8080,
        build_info,
    });

    AppState { config }
}

#[tokio::test]
async fn version_returns_build_info() -> Result<(), Box<dyn std::error::Error>> {
    let app = build_app(get_app_state_mock());

    let response = app
        .oneshot(Request::get("/version.json").body(Body::empty())?)
        .await?;

    assert_eq!(response.status(), StatusCode::OK);

    let bytes = response.into_body().collect().await?.to_bytes();
    let json: serde_json::Value = serde_json::from_slice(&bytes)?;
    assert_eq!(json["service"], "api");
    assert_eq!(json["version"], "0.1.0");
    assert_eq!(json["commit"], "sha12345");
    assert_eq!(json["builtAt"], "2026-12-29T14:10:55Z");

    Ok(())
}

#[tokio::test]
async fn openapi_returns_non_empty() -> Result<(), Box<dyn std::error::Error>> {
    let app = build_app(get_app_state_mock());

    let response = app
        .oneshot(Request::get("/openapi.json").body(Body::empty())?)
        .await?;

    assert_eq!(response.status(), StatusCode::OK);

    let bytes = response.into_body().collect().await?.to_bytes();
    let json: serde_json::Value = serde_json::from_slice(&bytes)?;
    assert!(!json["paths"]["/version.json"].is_null());
    assert!(!json["components"]["schemas"]["ProblemDetails"].is_null());

    Ok(())
}

#[tokio::test]
async fn nonexistent_returns_not_found() -> Result<(), Box<dyn std::error::Error>> {
    let app = build_app(get_app_state_mock());

    let response = app
        .oneshot(Request::get("/nonexistent").body(Body::empty())?)
        .await?;

    assert_eq!(response.status(), StatusCode::NOT_FOUND);
    assert_eq!(
        response
            .headers()
            .get(header::CONTENT_TYPE)
            .ok_or("missing content-type")?
            .to_str()?,
        "application/problem+json"
    );

    let bytes = response.into_body().collect().await?.to_bytes();
    let json: serde_json::Value = serde_json::from_slice(&bytes)?;
    assert_eq!(json["status"], 404);
    assert_eq!(json["type"], "about:blank");

    Ok(())
}
