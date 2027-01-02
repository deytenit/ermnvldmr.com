use axum::{Json, Router, routing::get};
use tower_http::{compression::CompressionLayer, cors::CorsLayer, trace::TraceLayer};
use utoipa::OpenApi;
use utoipa_axum::router::OpenApiRouter;

use crate::{
    app::routes::version::{self},
    shared::{
        error::{AppError, ProblemDetails},
        state::AppState,
    },
};

#[derive(utoipa::OpenApi)]
#[openapi(info(title = "api.ermnvldmr.com"), components(schemas(ProblemDetails)))]
struct ApiDoc;

pub fn build_app(state: AppState) -> Router {
    let (router, api) = OpenApiRouter::with_openapi(ApiDoc::openapi())
        .merge(version::router())
        .split_for_parts();

    router
        .route(
            "/openapi.json",
            get(move || {
                let api = api.clone();
                async move { Json(api) }
            }),
        )
        .fallback(|| async { AppError::NotFound(String::from("route not found")) })
        .with_state(state)
        .layer(CompressionLayer::new())
        .layer(CorsLayer::permissive())
        .layer(TraceLayer::new_for_http())
}
