from sqlmodel import SQLModel, Session, create_engine
from config import settings

# pool_pre_ping replaces connections that died while the app was idle, like after a database restart
engine = create_engine(settings.database_url, echo=settings.db_echo, pool_pre_ping=True)

def create_db_and_tables():
    SQLModel.metadata.create_all(engine)

def get_session():
    with Session(engine) as session:
        yield session