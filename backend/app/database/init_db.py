from app.database.connection import Base, engine

# Register all SQLAlchemy models
import app.models.init_models

def create_tables():
    print("Creating database tables...")

    Base.metadata.create_all(bind=engine)

    print("Database tables created successfully!")


if __name__ == "__main__":
    create_tables()