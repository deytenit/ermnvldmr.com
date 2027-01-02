use axum::{Json, extract::State};
use serde::Serialize;
use utoipa_axum::{router::OpenApiRouter, routes};

use crate::shared::{config::BuildInfo, state::AppState};

#[derive(Debug, Serialize, utoipa::ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct VersionResponse {
    pub service: String,
    pub version: String,
    pub commit: String,
    pub built_at: String,
}

impl From<&BuildInfo> for VersionResponse {
    fn from(value: &BuildInfo) -> Self {
        Self {
            service: value.service.clone(),
            version: value.version.clone(),
            commit: value.commit.clone(),
            built_at: value.built_at.clone(),
        }
    }
}

#[utoipa::path(
    get,
    path = "/version.json",
    tag = "meta",
    responses(
        (status = 200, description = "Service build and version info", body = VersionResponse)
    )
)]
pub async fn get_version(State(state): State<AppState>) -> Json<VersionResponse> {
    Json(VersionResponse::from(&state.config.build_info))
}

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new().routes(routes!(get_version))
}
