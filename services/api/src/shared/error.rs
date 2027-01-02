use axum::{
    Json,
    http::{StatusCode, header},
    response::IntoResponse,
};
use serde::Serialize;

const DEFAULT_PROBLEM_TYPE: &str = "about:blank";

#[derive(Debug, Serialize, utoipa::ToSchema)]
pub struct ProblemDetails {
    #[serde(rename = "type")]
    pub problem_type: String,
    pub title: String,
    pub status: u16,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub instance: Option<String>,
}

#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("not found: {0}")]
    NotFound(String),
    #[error("bad request: {0}")]
    BadRequest(String),
    #[error("internal server error")]
    InternalServerError,
}

impl IntoResponse for AppError {
    fn into_response(self) -> axum::response::Response {
        let (status_code, detail): (StatusCode, Option<String>) = match self {
            Self::NotFound(title) => (StatusCode::NOT_FOUND, Option::Some(title)),
            Self::BadRequest(title) => (StatusCode::BAD_REQUEST, Option::Some(title)),
            Self::InternalServerError => (StatusCode::INTERNAL_SERVER_ERROR, Option::None),
        };
        let problem_details: ProblemDetails = ProblemDetails {
            problem_type: String::from(DEFAULT_PROBLEM_TYPE),
            title: status_code
                .canonical_reason()
                .unwrap_or("Unknown error")
                .to_string(),
            status: StatusCode::as_u16(&status_code),
            detail,
            instance: Option::None,
        };
        (
            status_code,
            [(header::CONTENT_TYPE, "application/problem+json")],
            Json(problem_details),
        )
            .into_response()
    }
}
