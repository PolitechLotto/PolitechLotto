from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Read from environment variables (case-insensitive), e.g. DATABASE_URL."""

    model_config = SettingsConfigDict(extra="ignore")

    database_url: str = "postgresql+asyncpg://betting:betting@localhost:5432/betting"
    lotto_url: str = "http://lotto:8000/api"
    wallet_url: str = "http://wallet:8000/internal"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
