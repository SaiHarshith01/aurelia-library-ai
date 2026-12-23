from typing import Literal

from pydantic import BaseModel

from app.modules.catalogue.schemas import BookOut

SearchMode = Literal["all", "title", "author", "isbn", "subject", "category", "publisher"]


class SearchResponse(BaseModel):
    query: str
    mode: SearchMode
    total: int
    page: int
    page_size: int
    items: list[BookOut]
