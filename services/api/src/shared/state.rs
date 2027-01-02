use std::sync::Arc;

use crate::shared::config::Config;

#[derive(Debug, Clone)]
pub struct AppState {
    pub config: Arc<Config>,
}
