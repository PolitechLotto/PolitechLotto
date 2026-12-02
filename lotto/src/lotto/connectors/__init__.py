from functools import lru_cache

from lotto.settings import get_settings

from .broker import MessageBroker
from .db import Database


class Connectors:
    db: Database
    broker: MessageBroker

    def __init__(self) -> None:
        settings = get_settings()
        self.db = Database(settings.database_url)
        self.broker = MessageBroker(settings.broker_url)


@lru_cache(maxsize=1)
def get_connectors_object() -> Connectors:
    return Connectors()


def get_database() -> Database:
    return get_connectors_object().db


def get_broker() -> MessageBroker:
    return get_connectors_object().broker
