"""Resets the database to the sample data, after asking. Run it with `npm run seed`."""

import sys

from support.database import database_path, reset_database


def main() -> int:
    path = database_path()
    if "--yes" not in sys.argv[1:]:
        print(f"This replaces every ticket in {path} with the sample data.")
        try:
            answer = input("Reset the database? [y/N] ")
        except EOFError:
            answer = ""
        if answer.strip().lower() not in ("y", "yes"):
            print("Nothing was changed.")
            return 0
    reset_database(path)
    print("The database now holds fresh sample data.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
