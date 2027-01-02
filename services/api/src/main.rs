use std::sync::Arc;

use api::shared::{config::Config, state::AppState};
use tracing_subscriber::EnvFilter;

async fn shutdown_signal() {
    let _ = tokio::signal::ctrl_c().await;
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| EnvFilter::new("api=debug,tower_http=debug")),
        )
        .init();

    let config = Config::from_env()?;
    let address = format!("{}:{}", config.host, config.port);
    let state = AppState {
        config: Arc::new(config),
    };
    let app = api::app::router::build_app(state);
    let listener = tokio::net::TcpListener::bind(&address).await?;
    tracing::info!(%address, "server listening");

    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await?;

    Ok(())
}
