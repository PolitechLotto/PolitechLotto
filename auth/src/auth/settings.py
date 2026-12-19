from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Read from environment variables (case-insensitive), e.g. DATABASE_URL."""

    model_config = SettingsConfigDict(extra="ignore")

    database_url: str = "postgresql+asyncpg://auth:auth@localhost:5432/auth"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
