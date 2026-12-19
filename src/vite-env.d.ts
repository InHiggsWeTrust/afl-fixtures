interface ImportMetaEnv {
  /** Full URL of the fixture endpoint. */
  readonly VITE_FIXTURE_API_URL?: string
  /** Base URL of the team logo bucket, without a trailing slash. */
  readonly VITE_TEAM_LOGO_BASE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
