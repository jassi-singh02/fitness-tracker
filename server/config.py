from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    app_name: str = "Fitness Tracker"
    env: str = "dev"
    log_level: str = "INFO"
    database_url: str
    db_echo: bool = False

    # The login. No defaults on purpose: without these the API refuses to start.
    # make_password.py creates both.
    app_password_hash: str = Field(pattern=r"^\$2[aby]\$\d\d\$.{53}$") # what a bcrypt hash looks like
    jwt_secret: str = Field(min_length=32)
    login_days: int = Field(default=30, gt=0)

    # hide_input_in_errors keeps a mistyped secret out of the startup logs
    model_config = SettingsConfigDict(env_file=".env", hide_input_in_errors=True)

    # Hosts like Railway give out postgresql://..., but SQLAlchemy needs to be told to use psycopg 3
    @field_validator("database_url")
    @classmethod
    def use_psycopg(cls, url: str) -> str:
        for prefix in ("postgres://", "postgresql://"):
            if url.startswith(prefix):
                return "postgresql+psycopg://" + url.removeprefix(prefix)
        return url

settings = Settings() # type: ignore[call-arg]
