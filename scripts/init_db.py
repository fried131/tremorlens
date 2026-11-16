import sys
import logging
import os

from dotenv import load_dotenv

load_dotenv()

logging.basicConfig(level=logging.INFO)

from tremorlens.settings import settings
from tremorlens.db import get_engine, Base


def main():
    try:
        engine = get_engine(settings.DATABASE_URL)
        Base.metadata.create_all(engine)
        print("Database initialised successfully.")
    except Exception as exc:
        print(f"Error initialising database: {exc}")
        sys.exit(1)


if __name__ == "__main__":
    main()
