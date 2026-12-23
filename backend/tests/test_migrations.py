from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect


def test_alembic_upgrade_and_downgrade(tmp_path: Path):
    db_file = tmp_path / "migration_check.db"
    url = f"sqlite:///{db_file.as_posix()}"

    backend_dir = Path(__file__).resolve().parent.parent
    cfg = Config(str(backend_dir / "alembic.ini"))
    cfg.set_main_option("script_location", str(backend_dir / "alembic"))
    cfg.set_main_option("sqlalchemy.url", url)

    engine = create_engine(url)
    with engine.begin() as connection:
        cfg.attributes["connection"] = connection
        cfg.attributes["skip_settings_url"] = True
        command.upgrade(cfg, "head")

    tables = set(inspect(engine).get_table_names())
    expected = {
        "roles",
        "departments",
        "users",
        "refresh_tokens",
        "publishers",
        "authors",
        "categories",
        "subjects",
        "books",
        "book_authors",
        "book_subjects",
        "book_editions",
        "library_locations",
        "physical_copies",
        "borrowings",
        "reservations",
        "audit_logs",
    }
    assert expected.issubset(tables)

    with engine.begin() as connection:
        cfg.attributes["connection"] = connection
        command.downgrade(cfg, "base")

    remaining = set(inspect(engine).get_table_names()) - {"alembic_version"}
    assert remaining == set()
    engine.dispose()
