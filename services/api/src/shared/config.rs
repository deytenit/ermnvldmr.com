#[derive(Debug, Clone)]
pub struct BuildInfo {
    pub service: String,
    pub version: String,
    pub commit: String,
    pub built_at: String,
}

#[derive(Debug, Clone)]
pub struct Config {
    pub host: String,
    pub port: u16,
    pub build_info: BuildInfo,
}

impl Config {
    /// Loads configuration from environment variables.
    ///
    /// # Errors
    /// Returns [`std::num::ParseIntError`] if `PORT` is not a valid `u16`.
    pub fn from_env() -> Result<Self, std::num::ParseIntError> {
        let build_info = BuildInfo {
            service: String::from("api"),
            version: std::env::var("BUILD_VERSION")
                .unwrap_or_else(|_| String::from(env!("CARGO_PKG_VERSION"))),
            commit: std::env::var("BUILD_COMMIT").unwrap_or_else(|_| String::from("unknown")),
            built_at: std::env::var("BUILD_BUILT_AT").unwrap_or_else(|_| String::from("unknown")),
        };

        Ok(Self {
            host: std::env::var("HOST").unwrap_or_else(|_| String::from("0.0.0.0")),
            port: std::env::var("PORT")
                .unwrap_or_else(|_| String::from("8080"))
                .parse::<u16>()?,
            build_info,
        })
    }
}
