class WalletNotFound(Exception):
    pass


class InsufficientBalance(Exception):
    """The balance would go below 0."""


class DuplicateTransaction(Exception):
    """A transaction of this type with this reference_id already exists."""


class InvalidDateRange(Exception):
    pass


class TooManyUserIds(Exception):
    pass
