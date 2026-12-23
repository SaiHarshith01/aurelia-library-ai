import re


def normalize_isbn(raw: str) -> str:
    """Strip hyphens/spaces and uppercase trailing check character."""
    return re.sub(r"[-\s]", "", raw.strip()).upper()


def is_valid_isbn10(cleaned: str) -> bool:
    if not re.fullmatch(r"\d{9}[\dX]", cleaned):
        return False
    total = sum((10 if ch == "X" else int(ch)) * (10 - idx) for idx, ch in enumerate(cleaned))
    return total % 11 == 0


def is_valid_isbn13(cleaned: str) -> bool:
    if not re.fullmatch(r"\d{13}", cleaned):
        return False
    total = sum(int(ch) * (1 if idx % 2 == 0 else 3) for idx, ch in enumerate(cleaned[:12]))
    check = (10 - (total % 10)) % 10
    return check == int(cleaned[12])


def validate_isbn(raw: str) -> str:
    """Return normalized ISBN-10 or ISBN-13 if checksum is valid; raise ValueError otherwise."""
    cleaned = normalize_isbn(raw)
    if len(cleaned) == 13 and is_valid_isbn13(cleaned):
        return cleaned
    if len(cleaned) == 10 and is_valid_isbn10(cleaned):
        return cleaned
    raise ValueError(
        f"Invalid ISBN '{raw}'. Provide a valid ISBN-10 or ISBN-13 with matching check digit."
    )
